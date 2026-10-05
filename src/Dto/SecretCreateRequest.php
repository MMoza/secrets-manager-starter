<?php

namespace App\Dto;

use App\Enum\SecretType;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * openapi SecretCreateRequest — todo lo sensible llega ya cifrado
 * (DOMAIN regla 9). El id es UUID v4 de cliente porque el AAD lo
 * necesita antes de cifrar (ADR-005).
 */
final readonly class SecretCreateRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Uuid]
        public string $id,
        #[Assert\NotBlank]
        #[Assert\Uuid]
        public string $vaultId,
        // null = en la raíz del vault; Uuid acepta null por diseño
        #[Assert\Uuid]
        public ?string $folderId,
        public SecretType $type,
        public bool $favorite,
        #[Assert\Valid]
        public Envelope $encryptedTitle,
        #[Assert\Valid]
        public Envelope $encryptedPayload,
    ) {
    }
}
