<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * openapi RegisterRequest — todo el material criptográfico se deriva y
 * genera en el cliente; el servidor solo persiste hasheo y envueltos.
 */
final readonly class RegisterRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Email]
        public string $email = '',
        public KdfParams $authKdf = new KdfParams(),
        // Formato exacto del verificador lo define el cliente (ADR-004);
        // el servidor solo exige presencia y longitud razonable.
        #[Assert\NotBlank]
        #[Assert\Length(min: 16, max: 512)]
        public string $verifier = '',
        public KdfParams $encKdf = new KdfParams(),
        public Envelope $wrappedVaultKey = new Envelope(),
    ) {
    }
}
