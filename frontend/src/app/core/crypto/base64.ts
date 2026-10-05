/**
 * Conversión base64 ↔ bytes para todo core/crypto: los envelopes viajan
 * en base64 (ADR-005) y Argon2id/Web Crypto trabajan con bytes.
 *
 * El tipo de retorno es `Uint8Array<ArrayBuffer>` (y no el genérico
 * `Uint8Array` = ArrayBufferLike): la Web Crypto de TS 6 solo acepta
 * vistas sobre ArrayBuffer real, nunca SharedArrayBuffer.
 */

export function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}
