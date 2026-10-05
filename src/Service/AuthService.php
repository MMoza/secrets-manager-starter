<?php

namespace App\Service;

use App\Dto\Envelope;
use App\Dto\KdfParams;
use App\Dto\PreloginResponse;
use App\Dto\RegisterRequest;
use App\Dto\SessionResponse;
use App\Entity\User;
use App\Repository\UserRepository;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Casos de uso de autenticación (ADR-002). Los controllers y el
 * LoginAuthenticator delegan aquí; la lógica de sesión (rotación, cookies)
 * vive en Symfony Security.
 */
final class AuthService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly UserRepository $users,
        private readonly UserPasswordHasherInterface $hasher,
    ) {
    }

    /**
     * Paso 1 del login en dos pasos: devuelve los parámetros KDF de la
     * ruta de autenticación. El 404 asume enumeración de emails (openapi).
     */
    public function prelogin(string $email): PreloginResponse
    {
        if (null === $user = $this->find($email)) {
            throw new NotFoundHttpException('No account for this email');
        }

        return new PreloginResponse(new KdfParams(
            salt: (string) $user->getAuthKdfSalt(),
            memory: (int) $user->getAuthKdfMemory(),
            time: (int) $user->getAuthKdfTime(),
            threads: (int) $user->getAuthKdfThreads(),
        ));
    }

    /**
     * Registra un usuario con todo el material criptográfico derivado en
     * el cliente: el servidor solo hashea el verificador (Argon2id) y
     * persiste salts/parámetros y la Vault Key envuelta.
     */
    public function register(RegisterRequest $payload): void
    {
        if (null !== $this->find($payload->email)) {
            throw new ConflictHttpException('Email already registered');
        }

        $user = new User();
        $user->setEmail(self::normalizeEmail($payload->email));
        $user->setVerifierHash($this->hasher->hashPassword($user, $payload->verifier));
        $user->setAuthKdfSalt($payload->authKdf->salt);
        $user->setAuthKdfMemory($payload->authKdf->memory);
        $user->setAuthKdfTime($payload->authKdf->time);
        $user->setAuthKdfThreads($payload->authKdf->threads);
        $user->setEncKdfSalt($payload->encKdf->salt);
        $user->setEncKdfMemory($payload->encKdf->memory);
        $user->setEncKdfTime($payload->encKdf->time);
        $user->setEncKdfThreads($payload->encKdf->threads);
        $user->setWrappedVaultKey($payload->wrappedVaultKey->toArray());

        $this->entityManager->persist($user);

        try {
            $this->entityManager->flush();
        } catch (UniqueConstraintViolationException) {
            // Carrera entre el check previo y el flush: el índice único de
            // la BD es el árbitro final (el check es solo UX)
            throw new ConflictHttpException('Email already registered');
        }
    }

    /** @return User|null usuario cuyo email case-insensitive coincide */
    public function find(string $email): ?User
    {
        $user = $this->users->findOneBy(['email' => self::normalizeEmail($email)]);

        return $user instanceof User ? $user : null;
    }

    /** Material de la sesión según openapi SessionResponse (no es secreto:
     * robar la cookie de sesión no da el contenido descifrado). */
    public function sessionResponse(User $user): SessionResponse
    {
        return new SessionResponse(
            email: (string) $user->getEmail(),
            encKdf: new KdfParams(
                salt: (string) $user->getEncKdfSalt(),
                memory: (int) $user->getEncKdfMemory(),
                time: (int) $user->getEncKdfTime(),
                threads: (int) $user->getEncKdfThreads(),
            ),
            wrappedVaultKey: Envelope::fromArray($user->getWrappedVaultKey()),
        );
    }

    private static function normalizeEmail(string $email): string
    {
        return strtolower(trim($email));
    }
}
