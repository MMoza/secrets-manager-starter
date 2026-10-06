<?php

namespace App\Enum;

/**
 * Lista cerrada de eventos auditables — SECURITY §7 sobre la columna
 * `event VARCHAR(64)` de audit_log (patrón D3: VARCHAR + backed enum,
 * nunca ENUM de MySQL). ADR-016: exactamente estos cinco, ni uno más.
 */
enum AuditEventType: string
{
    case LoginSucceeded = 'LoginSucceeded';
    case LoginFailed = 'LoginFailed';
    case SecretCreated = 'SecretCreated';
    case SecretUpdated = 'SecretUpdated';
    case SecretDeleted = 'SecretDeleted';
}
