import { argon2id } from 'hash-wasm';

/**
 * Derivación del verificador de autenticación (ADR-004) con Argon2id
 * vía WASM. Los parámetros (salt, m, t, p) llegan de prelogin y son
 * distintos por usuario; nunca se comparten con la ruta de cifrado.
 *
 * Pensado para ejecutarse dentro de un Web Worker (ADR-004, punto 5),
 * pero es una función pura para poder testearla sin worker. La salida
 * en base64 es el verificador que viaja al servidor: la misma
 * implementación en PHP (sodium_crypto_pwhash) debe producir bytes
 * idénticos — el vector fijo de tests ancla ese invariante.
 */
export interface VerifierInput {
  password: string;
  /** Salt en base64 tal y como lo devuelve prelogin */
  salt: string;
  /** Argon2id m en KiB */
  memory: number;
  /** Argon2id t */
  time: number;
  /** Argon2id p */
  threads: number;
}

export async function deriveVerifier(input: VerifierInput): Promise<string> {
  const hash = await argon2id({
    password: input.password,
    salt: base64ToBytes(input.salt),
    iterations: input.time,
    parallelism: input.threads,
    memorySize: input.memory,
    hashLength: 32,
    // hash-wasm no admite 'base64': se codifica desde los bytes crudos
    outputType: 'binary',
  });

  return bytesToBase64(hash);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}
