<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Filtro de los listados GET /secrets y GET /folders (openapi
 * VaultIdQuery): el filtrado por carpeta y la búsqueda se hacen en
 * cliente (DOMAIN regla 10), el servidor solo segmenta por vault.
 */
final readonly class VaultQuery
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Uuid]
        public string $vaultId = '',
    ) {
    }
}
