<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * openapi LoginRequest — el cliente envía el verificador derivado con los
 * parámetros de prelogin; nunca la Master Password (ADR-002).
 */
final readonly class LoginRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Email]
        public string $email = '',
        #[Assert\NotBlank]
        #[Assert\Length(min: 16, max: 512)]
        public string $verifier = '',
    ) {
    }
}
