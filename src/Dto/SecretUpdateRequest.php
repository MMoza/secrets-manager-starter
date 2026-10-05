<?php

namespace App\Dto;

use App\Enum\SecretType;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * openapi SecretUpdateRequest — reemplazo completo de los campos
 * editables (el id viene del path). Cambiar vaultId obliga al cliente a
 * re-cifrar con el nuevo AAD (ADR-005); mover de carpeta, no.
 */
final readonly class SecretUpdateRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Uuid]
        public string $vaultId,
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
