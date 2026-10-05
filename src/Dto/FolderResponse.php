<?php

namespace App\Dto;

use App\Entity\Folder;

/** openapi Folder — nombre cifrado, metadata estructural en claro. */
final readonly class FolderResponse
{
    public function __construct(
        public string $id,
        public string $vaultId,
        public Envelope $encryptedName,
        public ?\DateTimeImmutable $createdAt,
        public ?\DateTimeImmutable $updatedAt,
    ) {
    }

    public static function fromFolder(Folder $folder): self
    {
        return new self(
            id: $folder->getId(),
            vaultId: (string) $folder->getVault()?->getId(),
            encryptedName: Envelope::fromArray($folder->getEncryptedName()),
            createdAt: $folder->getCreatedAt(),
            updatedAt: $folder->getUpdatedAt(),
        );
    }
}
