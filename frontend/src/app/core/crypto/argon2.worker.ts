/// <reference lib="webworker" />
import { deriveMasterKey } from './derive-master-key';
import { deriveVerifier } from './derive-verifier';

/**
 * Web Worker que ejecuta Argon2id fuera del hilo principal para que la
 * derivación (m = 64 MiB por defecto) no bloquee la UI (ADR-004, punto 5).
 * Atiende las dos rutas con mensajes distintas — verificador (auth) y
 * Master Key (cifrado) — con parámetros nunca compartidos (ADR-004).
 * Solo recibe y envía mensajes: la lógica son las funciones puras de los
 * módulos vecinos, las mismas que cubren los tests.
 */
type DeriveJob =
  | ({ op: 'verifier' } & { password: string; salt: string; memory: number; time: number; threads: number })
  | ({ op: 'masterKey' } & { password: string; salt: string; memory: number; time: number; threads: number });

const worker = self as DedicatedWorkerGlobalScope;

worker.onmessage = async ({ data }: MessageEvent<DeriveJob>) => {
  const result = data.op === 'masterKey' ? await deriveMasterKey(data) : await deriveVerifier(data);
  worker.postMessage(result);
};

worker.onerror = (event) => {
  // Sin esto el error queda silenciado y la promesa del cliente no se rechaza
  console.error('argon2 worker error', event);
  worker.close();
};
