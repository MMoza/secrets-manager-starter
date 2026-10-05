<?php

namespace App\Dto;

use App\Entity\Secret;
use App\Enum\SecretType;

/**
 * openapi Secret — solo metadata estructural en claro (DOMAIN regla 9):
 * ids, tipo, favorito y timestamps; títulos y payload como envelopes.
 */
final readonly class SecretResponse
{
    public function __construct(
        public string $id,
        public string $vaultId,
        public ?string $folderId,
        public SecretType $type,
        public bool $favorite,
        public Envelope $encryptedTitle,
        public Envelope $encryptedPayload,
        public ?\DateTimeImmutable $createdAt,
        public ?\DateTimeImmutable $updatedAt,
    ) {
    }

    public static function fromSecret(Secret $secret): self
    {
        return new self(
            id: $secret->getId(),
            vaultId: (string) $secret->getVault()?->getId(),
            folderId: $secret->getFolder()?->getId(),
            type: $secret->getType(),
            favorite: $secret->isFavorite(),
            encryptedTitle: Envelope::fromArray($secret->getEncryptedTitle()),
            encryptedPayload: Envelope::fromArray($secret->getEncryptedPayload()),
            createdAt: $secret->getCreatedAt(),
            updatedAt: $secret->getUpdatedAt(),
        );
    }
}
