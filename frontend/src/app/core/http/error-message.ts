import { HttpErrorResponse } from '@angular/common/http';
import { CryptoError } from '../crypto/envelope';

/**
 * Traduce errores de las operaciones de vault a un mensaje para la UI:
 * los CryptoError ya vienen redactados para la persona usuaria; de HTTP
 * se lee el problem+json del contrato; el resto cae en el texto genérico.
 */
export function errorMessage(error: unknown, fallback = 'Error inesperado. Inténtalo de nuevo.'): string {
  if (error instanceof CryptoError) {
    return error.message;
  }
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (error.status === 0) {
    return 'No se pudo conectar con el servidor.';
  }

  const problem = error.error as { title?: string; detail?: string } | null;

  if (error.status === 404) {
    return 'No existe o no tienes acceso a este recurso.';
  }
  if (error.status === 429) {
    return problem?.detail ?? 'Demasiadas peticiones. Espera un momento y vuelve a probar.';
  }

  return problem?.detail ?? problem?.title ?? fallback;
}
