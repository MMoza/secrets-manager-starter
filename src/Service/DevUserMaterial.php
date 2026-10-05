<?php

namespace App\Service;

use App\Dto\RegisterRequest;

/**
 * Material de registro completo: lo que el cliente generaría al
 * registrarse (ADR-002 a ADR-005) más la Vault Key en claro, que solo
 * la herramienta de desarrollo necesita para sellar el vault demo con
 * la misma clave que acaba de envolver (ADR-013, punto 5).
 */
final readonly class DevUserMaterial
{
    public function __construct(
        public RegisterRequest $request,
        public string $vaultKey,
    ) {
    }
}
