<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * openapi FolderRenameRequest — solo cambia el nombre cifrado; mover
 * carpetas entre vaults no está en el contrato de Phase 5.
 */
final readonly class FolderRenameRequest
{
    public function __construct(
        #[Assert\Valid]
        public Envelope $encryptedName,
    ) {
    }
}
