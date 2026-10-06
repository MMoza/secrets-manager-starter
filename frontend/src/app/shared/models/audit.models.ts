/** Eventos exactos de SECURITY §7 (ADR-016), en el enum del contrato. */
export type AuditEvent =
  | 'LoginSucceeded'
  | 'LoginFailed'
  | 'SecretCreated'
  | 'SecretUpdated'
  | 'SecretDeleted';

/**
 * Fila del log (openapi AuditLog): solo metadata — nunca títulos,
 * payloads ni ciphertext (DOMAIN regla 7 / ADR-016).
 */
export interface AuditLogItem {
  id: number;
  event: AuditEvent;
  context: AuditContext | null;
  ip: string | null;
  createdAt: string;
}

export interface AuditContext {
  resourceType: string;
  resourceId: string;
}

/** Respuesta paginada de GET /api/audit (openapi AuditLogPage). */
export interface AuditLogPage {
  items: AuditLogItem[];
  page: number;
  pageSize: number;
  total: number;
}
