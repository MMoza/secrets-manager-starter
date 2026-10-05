<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * openapi FolderCreateRequest — id, vault y nombre cifrado vienen del
 * cliente. folderId no existe aquí: una carpeta cuelga de un vault.
 */
final readonly class FolderCreateRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Uuid]
        public string $id,
        #[Assert\NotBlank]
        #[Assert\Uuid]
        public string $vaultId,
        #[Assert\Valid]
        public Envelope $encryptedName,
    ) {
    }
}
