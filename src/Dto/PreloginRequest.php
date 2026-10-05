<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** openapi PreloginRequest — paso 1 del login en dos pasos (ADR-002.4). */
final readonly class PreloginRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Email]
        public string $email = '',
    ) {
    }
}
