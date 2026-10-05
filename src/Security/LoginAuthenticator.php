<?php

namespace App\Security;

use App\Dto\LoginRequest;
use App\Entity\User;
use App\Service\AuthService;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAuthenticationException;
use Symfony\Component\Security\Core\Exception\UserNotFoundException;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Security\Core\User\UserProviderInterface;
use Symfony\Component\Security\Http\Authenticator\AbstractAuthenticator;
use Symfony\Component\Security\Http\Authenticator\Passport\Badge\UserBadge;
use Symfony\Component\Security\Http\Authenticator\Passport\Passport;
use Symfony\Component\Security\Http\Authenticator\Passport\SelfValidatingPassport;
use Symfony\Component\Serializer\SerializerInterface;

/**
 * Authenticator personalizado de POST /api/auth/login (decisión Phase 3):
 * verifica el verificador con Argon2id vía UserPasswordHasher, consume el
 * rate limit por IP+email ANTES de hashear, rota el id de sesión y
 * responde con el material de la Vault Key (openapi SessionResponse).
 */
final class LoginAuthenticator extends AbstractAuthenticator
{
    /**
     * Hash Argon2id sintético de la cadena 'dummy' (parámetros por defecto,
     * 64 MiB). No es secreto: solo se usa para igualar el coste de
     * verificación cuando el email no existe (mitigación de timing).
     */
    private const DUMMY_HASH = '$argon2id$v=19$m=65536,t=4,p=1$VEFIeC9JSE45bDl5cGRtNA$pBVKxDK/r2AyBgMvNQUiZT2m4kGv18oQTwXMvjRVN7I';

    public function __construct(
        private readonly UserProviderInterface $userProvider,
        private readonly UserPasswordHasherInterface $hasher,
        private readonly SerializerInterface $serializer,
        private readonly AuthService $authService,
        #[Autowire(service: 'limiter.login')]
        private readonly RateLimiterFactory $loginRateLimiter,
    ) {
    }

    public function supports(Request $request): ?bool
    {
        return $request->isMethod('POST') && '/api/auth/login' === $request->getPathInfo();
    }

    public function authenticate(Request $request): Passport
    {
        try {
            $credentials = $this->serializer->deserialize($request->getContent(), LoginRequest::class, 'json');
        } catch (\Throwable) {
            throw new CustomUserMessageAuthenticationException('Invalid login payload');
        }

        if (!$credentials instanceof LoginRequest) {
            throw new CustomUserMessageAuthenticationException('Invalid login payload');
        }

        $email = strtolower(trim($credentials->email));

        // Rate limit por IP+email (5/min, decisión Phase 3): se consume
        // antes del Argon2id para que verificar no sea un DoS barato
        $rate = $this->loginRateLimiter->create($request->getClientIp().'~'.$email)->consume();
        if (!$rate->isAccepted()) {
            throw new TooManyRequestsHttpException(
                $rate->getRetryAfter()->getTimestamp() - time(),
                'Too many login attempts',
            );
        }

        try {
            $user = $this->userProvider->loadUserByIdentifier($email);
        } catch (UserNotFoundException) {
            // Mismo coste de verificación aunque el email no exista
            $dummy = new User();
            $dummy->setVerifierHash(self::DUMMY_HASH);
            $this->hasher->isPasswordValid($dummy, $credentials->verifier);

            throw new CustomUserMessageAuthenticationException('Invalid credentials');
        }

        if (!$this->hasher->isPasswordValid($user, $credentials->verifier)) {
            throw new CustomUserMessageAuthenticationException('Invalid credentials');
        }

        return new SelfValidatingPassport(new UserBadge($email, static fn (): UserInterface => $user));
    }

    public function onAuthenticationSuccess(Request $request, TokenInterface $token, string $firewallName): ?Response
    {
        $user = $token->getUser();
        \assert($user instanceof User);

        // Rotación del id de sesión en el login (ADR-002.5): previene
        // fijación de sesión — el id previo (si existía) queda invalidado
        $request->getSession()->migrate(true);

        return new Response(
            $this->serializer->serialize($this->authService->sessionResponse($user), 'json'),
            Response::HTTP_OK,
            ['Content-Type' => 'application/json'],
        );
    }

    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): ?Response
    {
        // Mensaje genérico: no distingue entre email inexistente y
        // verificador incorrecto (la enumeración la asume solo prelogin)
        return ProblemResponse::create(401, $exception->getMessage() ?: 'Invalid credentials');
    }
}
