<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Salt y parámetros Argon2id de una ruta de derivación (openapi KdfParams).
 * Las rutas de autenticación y de cifrado nunca comparten valores (ADR-004).
 */
final readonly class KdfParams
{
    public const BASE64 = '/^[A-Za-z0-9+\/]+={0,2}$/';

    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Regex(self::BASE64, message: 'Debe ser salt en base64')]
        public string $salt = '',
        #[Assert\GreaterThan(0)]
        public int $memory = 0,
        #[Assert\GreaterThan(0)]
        public int $time = 0,
        #[Assert\GreaterThan(0)]
        public int $threads = 0,
    ) {
    }
}
