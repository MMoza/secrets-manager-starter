<?php

namespace App\Dto;

use App\Entity\AuditLog;

/**
 * Página de eventos de auditoría (openapi AuditLogPage): más recientes
 * primero, con el total para la paginación de la UI.
 */
final readonly class AuditLogPageResponse
{
    /** @param AuditLogItemResponse[] $items */
    public function __construct(
        public array $items,
        public int $page,
        public int $pageSize,
        public int $total,
    ) {
    }

    /** @param AuditLog[] $logs */
    public static function create(array $logs, int $page, int $pageSize, int $total): self
    {
        return new self(
            items: array_map(AuditLogItemResponse::fromAuditLog(...), $logs),
            page: $page,
            pageSize: $pageSize,
            total: $total,
        );
    }
}
