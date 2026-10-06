<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Envelope AES-256-GCM versionado (ADR-005, openapi Envelope):
 * {v, alg, iv, ct}. El iv es aleatorio de 96 bits por operación.
 *
 * Al introducir vN, relajar la restricción de versión a la lista de
 * versiones soportadas ANTES de desplegar el cliente que la emite
 * (ADR-014, procedimiento servidor → cliente).
 */
final readonly class Envelope
{
    public function __construct(
        #[Assert\IdenticalTo(1)]
        public int $v = 0,
        #[Assert\Choice(choices: ['A256GCM'])]
        public string $alg = '',
        #[Assert\NotBlank]
        #[Assert\Regex(KdfParams::BASE64, message: 'Debe ser iv en base64')]
        public string $iv = '',
        #[Assert\NotBlank]
        #[Assert\Regex(KdfParams::BASE64, message: 'Debe ser ciphertext en base64')]
        public string $ct = '',
    ) {
    }

    /** @param array{v?: mixed, alg?: mixed, iv?: mixed, ct?: mixed} $data */
    public static function fromArray(array $data): self
    {
        return new self(
            v: (int) ($data['v'] ?? 0),
            alg: (string) ($data['alg'] ?? ''),
            iv: (string) ($data['iv'] ?? ''),
            ct: (string) ($data['ct'] ?? ''),
        );
    }

    /** @return array{v: int, alg: string, iv: string, ct: string} */
    public function toArray(): array
    {
        return ['v' => $this->v, 'alg' => $this->alg, 'iv' => $this->iv, 'ct' => $this->ct];
    }
}
