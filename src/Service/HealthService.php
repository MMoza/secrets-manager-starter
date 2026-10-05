<?php

namespace App\Service;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Ejemplo de servicio con autowiring (Phase 1 — Symfony Foundation).
 *
 * Los argumentos se resuelven en el contenedor:
 *  - %env(APP_NAME)% se lee en runtime desde .env / variables de entorno.
 *  - %kernel.environment% es un parámetro interno del framework.
 */
final class HealthService
{
    public function __construct(
        #[Autowire('%env(APP_NAME)%')]
        private readonly string $appName,
        #[Autowire('%kernel.environment%')]
        private readonly string $environment,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function report(): array
    {
        return [
            'status' => 'ok',
            'service' => $this->appName,
            'environment' => $this->environment,
            'time' => (new \DateTimeImmutable())->format(\DateTimeInterface::ATOM),
        ];
    }
}
