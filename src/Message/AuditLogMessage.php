<?php

namespace App\Message;

use App\Enum\AuditEventType;

/**
 * Evento de auditoría en vuelo (ADR-016): solo metadata — tipo, usuario,
 * contexto de ids e IP. Los títulos, payloads y ciphertext jamás pasan
 * por aquí (SECURITY §7). Lo publica el servicio Audit y lo persiste
 * AuditLogMessageHandler; el transporte (sync en dev/test, doctrine en
 * producción) decide si corre en línea o en el worker.
 */
final readonly class AuditLogMessage
{
    /**
     * @param array<string, mixed>|null $context solo {resourceType, resourceId}
     * @param string|null               $userId  BIGINT como cadena (patrón de User::$id)
     */
    public function __construct(
        public AuditEventType $event,
        public ?string $userId,
        public ?array $context,
        public ?string $ip,
    ) {
    }
}
