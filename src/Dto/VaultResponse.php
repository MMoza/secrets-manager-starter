<?php

namespace App\Dto;

use App\Entity\Vault;

/**
 * openapi Vault — la normalización la hace el Serializer de Symfony
 * ($this->json): Envelope a JSON, DateTimeImmutable a date-time.
 */
final readonly class VaultResponse
{
    public function __construct(
        public string $id,
        public Envelope $encryptedName,
        public ?\DateTimeImmutable $createdAt,
        public ?\DateTimeImmutable $updatedAt,
    ) {
    }

    public static function fromVault(Vault $vault): self
    {
        return new self(
            id: $vault->getId(),
            encryptedName: Envelope::fromArray($vault->getEncryptedName()),
            createdAt: $vault->getCreatedAt(),
            updatedAt: $vault->getUpdatedAt(),
        );
    }
}
