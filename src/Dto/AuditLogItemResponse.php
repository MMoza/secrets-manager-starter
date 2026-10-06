<?php

namespace App\Dto;

use App\Entity\AuditLog;

/**
 * Evento de auditoría en JSON (openapi AuditLog): solo metadata — el
 * contexto es no sensible por definición (ADR-016).
 */
final readonly class AuditLogItemResponse
{
    public function __construct(
        public int $id,
        public string $event,
        public ?array $context,
        public ?string $ip,
        public ?\DateTimeImmutable $createdAt,
    ) {
    }

    public static function fromAuditLog(AuditLog $log): self
    {
        return new self(
            id: (int) $log->getId(),
            event: $log->getEvent()->value,
            context: $log->getContext(),
            ip: $log->getIp(),
            createdAt: $log->getCreatedAt(),
        );
    }
}
