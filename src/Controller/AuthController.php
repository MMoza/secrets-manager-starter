<?php

namespace App\Controller;

use App\Dto\PreloginRequest;
use App\Dto\RegisterRequest;
use App\Entity\User;
use App\Service\AuthService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\RateLimit;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Endpoints de autenticación según openapi.yaml (tag auth). Controller
 * delgado (ARCHITECTURE.md §3): delega en AuthService. El login vive en
 * LoginAuthenticator (firewall 'api') y el logout en el LogoutListener.
 */
#[Route('/api/auth')]
final class AuthController extends AbstractController
{
    public function __construct(
        private readonly AuthService $authService,
    ) {
    }

    #[Route('/prelogin', name: 'auth_prelogin', methods: ['POST'])]
    #[RateLimit(limiter: 'prelogin')]
    public function prelogin(#[MapRequestPayload] PreloginRequest $payload): JsonResponse
    {
        return $this->json($this->authService->prelogin($payload->email));
    }

    #[Route('/register', name: 'auth_register', methods: ['POST'])]
    #[RateLimit(limiter: 'register')]
    public function register(#[MapRequestPayload] RegisterRequest $payload): Response
    {
        $this->authService->register($payload);

        // openapi: 201 y el cliente debe hacer login después (sin sesión
        // automática)
        return new Response(null, Response::HTTP_CREATED);
    }

    #[Route('/login', name: 'auth_login', methods: ['POST'])]
    public function login(): void
    {
        // Interceptado por LoginAuthenticator (firewall 'api') en
        // kernel.request antes de llegar al controller: el router solo
        // necesita que la ruta exista para que el firewall pueda verla
        throw new \LogicException('Intercepted by LoginAuthenticator.');
    }

    #[Route('/session', name: 'auth_session', methods: ['GET'])]
    public function session(): JsonResponse
    {
        $user = $this->getUser();
        \assert($user instanceof User);

        // Voter de ejemplo (decisión Phase 3): este endpoint solo expone
        // material del propio usuario
        $this->denyAccessUnlessGranted('OWN', $user);

        return $this->json($this->authService->sessionResponse($user));
    }

    #[Route('/logout', name: 'app_logout', methods: ['POST'])]
    public function logout(): void
    {
        // El LogoutListener del firewall 'api' (security.yaml) intercepta
        // esta ruta en kernel.request antes de llegar al controller:
        // invalida la sesión y LogoutResponseListener responde 204.
        throw new \LogicException('Intercepted by the logout firewall listener.');
    }
}
