<?php

namespace App\Dto;

/**
 * openapi SessionResponse — material para desenvolver la Vault Key en el
 * navegador. Robar la cookie de sesión no da acceso al contenido
 * descifrado (ADR-002 consecuencias).
 */
final readonly class SessionResponse
{
    public function __construct(
        public string $email,
        public KdfParams $encKdf,
        public Envelope $wrappedVaultKey,
    ) {
    }
}
