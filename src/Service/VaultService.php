<?php

namespace App\Service;

use App\Dto\VaultCreateRequest;
use App\Dto\VaultResponse;
use App\Entity\User;
use App\Entity\Vault;
use App\Repository\VaultRepository;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Authorization\AuthorizationCheckerInterface;

/**
 * Casos de uso de vaults (openapi tag vaults). El alcance se decide con
 * el voter OWN replicado sobre Vault (decisión Phase 3): un recurso de
 * otro usuario responde 404, jamás 403 (openapi NotFound).
 */
final class VaultService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly VaultRepository $vaults,
        private readonly AuthorizationCheckerInterface $authorization,
    ) {
    }

    /** @return VaultResponse[] */
    public function list(User $user): array
    {
        return array_map(
            VaultResponse::fromVault(...),
            $this->vaults->findBy(['user' => $user], ['createdAt' => 'ASC']),
        );
    }

    public function create(User $user, VaultCreateRequest $payload): VaultResponse
    {
        $vault = new Vault($payload->id);
        $vault->setUser($user);
        $vault->setEncryptedName($payload->encryptedName->toArray());

        $this->entityManager->persist($vault);

        try {
            $this->entityManager->flush();
        } catch (UniqueConstraintViolationException) {
            // Id de cliente duplicado (reintento o mala intención): el
            // contrato de /vaults solo contempla 422 y no revela a quién
            // pertenece el vault existente
            throw new UnprocessableEntityHttpException('Vault id already exists');
        }

        return VaultResponse::fromVault($vault);
    }

    public function get(string $vaultId): VaultResponse
    {
        return VaultResponse::fromVault($this->requireOwned($vaultId));
    }

    /** Resuelve un vault con OWN (voter); 404 si no existe o es de otro. */
    public function requireOwned(string $vaultId): Vault
    {
        $vault = $this->vaults->find($vaultId);

        if (!$vault instanceof Vault || !$this->authorization->isGranted('OWN', $vault)) {
            throw new NotFoundHttpException('Vault not found');
        }

        return $vault;
    }
}
