import type { SecretType } from './models/vault.models';

/** Los 5 tipos del enum con su etiqueta de UI (ADR-013). */
export const SECRET_TYPES: readonly { value: SecretType; label: string }[] = [
  { value: 'password', label: 'Contraseña' },
  { value: 'api_key', label: 'API key' },
  { value: 'credential', label: 'Credencial' },
  { value: 'env_var', label: 'Variable de entorno' },
  { value: 'secure_note', label: 'Nota segura' },
];

export function secretTypeLabel(type: SecretType): string {
  return SECRET_TYPES.find((item) => item.value === type)?.label ?? type;
}
