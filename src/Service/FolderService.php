<?php

namespace App\Service;

use App\Dto\FolderCreateRequest;
use App\Dto\FolderRenameRequest;
use App\Dto\FolderResponse;
use App\Entity\Folder;
use App\Repository\FolderRepository;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Authorization\AuthorizationCheckerInterface;

/**
 * Casos de uso de carpetas (openapi tag folders). Al borrar una
 * carpeta, sus secretos vuelven a la raíz: el FK es ON DELETE SET NULL
 * (MODEL.md D3) y el contenido nunca se borra en cascada (DOMAIN regla 6).
 */
final class FolderService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly FolderRepository $folders,
        private readonly VaultService $vaults,
        private readonly AuthorizationCheckerInterface $authorization,
    ) {
    }

    /** @return FolderResponse[] */
    public function listByVault(string $vaultId): array
    {
        $vault = $this->vaults->requireOwned($vaultId);

        return array_map(
            FolderResponse::fromFolder(...),
            $this->folders->findBy(['vault' => $vault], ['createdAt' => 'ASC']),
        );
    }

    public function create(FolderCreateRequest $payload): FolderResponse
    {
        $vault = $this->vaults->requireOwned($payload->vaultId);

        $folder = new Folder($payload->id);
        $folder->setVault($vault);
        $folder->setEncryptedName($payload->encryptedName->toArray());

        $this->entityManager->persist($folder);

        try {
            $this->entityManager->flush();
        } catch (UniqueConstraintViolationException) {
            throw new UnprocessableEntityHttpException('Folder id already exists');
        }

        return FolderResponse::fromFolder($folder);
    }

    public function rename(string $folderId, FolderRenameRequest $payload): FolderResponse
    {
        $folder = $this->requireOwnedFolder($folderId);
        $folder->setEncryptedName($payload->encryptedName->toArray());

        $this->entityManager->flush();

        return FolderResponse::fromFolder($folder);
    }

    public function delete(string $folderId): void
    {
        $folder = $this->requireOwnedFolder($folderId);

        // El SET NULL del FK devuelve los secretos a la raíz en BD
        $this->entityManager->remove($folder);
        $this->entityManager->flush();
    }

    private function requireOwnedFolder(string $folderId): Folder
    {
        $folder = $this->folders->find($folderId);

        if (!$folder instanceof Folder || !$this->authorization->isGranted('OWN', $folder)) {
            throw new NotFoundHttpException('Folder not found');
        }

        return $folder;
    }
}
