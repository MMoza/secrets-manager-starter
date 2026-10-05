<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * openapi VaultCreateRequest — id y nombre generados en el cliente
 * (AAD de ADR-005/ADR-012). Sin valor por defecto: lo que el contrato
 * marca como required lo exige también el constructor — si no viene en
 * el payload, MapRequestPayload responde 422 (collect_denormalization_errors).
 */
final readonly class VaultCreateRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Uuid]
        public string $id,
        #[Assert\Valid]
        public Envelope $encryptedName,
    ) {
    }
}
