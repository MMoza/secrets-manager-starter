/// <reference lib="webworker" />
import { deriveVerifier } from './derive-verifier';

/**
 * Web Worker que ejecuta Argon2id fuera del hilo principal para que la
 * derivación (m = 64 MiB por defecto) no bloquee la UI (ADR-004, punto 5).
 * Solo recibe y envía mensajes: la lógica es la función pura del módulo
 * vecino, la misma que cubren los tests.
 */
const worker = self as DedicatedWorkerGlobalScope;

worker.onmessage = async ({ data }: MessageEvent<{ password: string; salt: string; memory: number; time: number; threads: number }>) => {
  const verifier = await deriveVerifier(data);
  worker.postMessage(verifier);
};

worker.onerror = (event) => {
  // Sin esto el error queda silenciado y la promesa del cliente no se rechaza
  console.error('argon2 worker error', event);
  worker.close();
};
