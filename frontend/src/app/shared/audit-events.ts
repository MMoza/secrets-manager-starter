import type { AuditEvent } from './models/audit.models';

/** Etiquetas en español de los eventos de ADR-016 (auditoría y Overview). */
export const EVENT_LABELS: Record<AuditEvent, string> = {
  LoginSucceeded: 'Inicio de sesión correcto',
  LoginFailed: 'Inicio de sesión fallido',
  SecretCreated: 'Secreto creado',
  SecretUpdated: 'Secreto actualizado',
  SecretDeleted: 'Secreto eliminado',
};
