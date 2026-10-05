import { argon2id } from 'hash-wasm';
import { base64ToBytes } from './base64';

/**
 * Derivación de la Master Key (ruta de cifrado, ADR-004/012) con
 * Argon2id vía WASM. Los parámetros llegan de `encKdf` en la sesión y
 * son independientes de los de autenticación: nunca se comparten
 * sal ni parámetros entre rutas (ADR-004, regla 3).
 *
 * Como la clave nunca sale del navegador, no hace falta anclarla con un
 * vector PHP: el servidor jamás la deriva. Su equivalente en PHP solo
 * existe en el comando demo (envuelve la Vault Key) y ahí sí que se
 * ancla con un vector compartido.
 *
 * Función pura para poder testearla sin Web Worker, igual que
 * deriveVerifier.
 */
export interface MasterKeyInput {
  password: string;
  /** Salt en base64 tal y como lo devuelve la sesión */
  salt: string;
  /** Argon2id m en KiB */
  memory: number;
  /** Argon2id t */
  time: number;
  /** Argon2id p */
  threads: number;
}

export async function deriveMasterKey(input: MasterKeyInput): Promise<Uint8Array> {
  return argon2id({
    password: input.password,
    salt: base64ToBytes(input.salt),
    iterations: input.time,
    parallelism: input.threads,
    memorySize: input.memory,
    hashLength: 32,
    outputType: 'binary',
  });
}
