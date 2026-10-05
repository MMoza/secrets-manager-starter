<?php

namespace App\Dto;

/** openapi respuesta de /auth/prelogin — solo la ruta de autenticación. */
final readonly class PreloginResponse
{
    public function __construct(
        public KdfParams $authKdf,
    ) {
    }
}
