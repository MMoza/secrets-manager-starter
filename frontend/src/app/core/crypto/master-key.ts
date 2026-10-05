import { Service, inject } from '@angular/core';
import type { KdfParams } from '../../shared/models/auth.models';

/**
 * Lanza la derivación de la Master Key en un Web Worker por operación
 * (ADR-004/012): misma mecánica que Verifier pero para la ruta de
 * cifrado, con los encKdf de la sesión. El resultado son 32 bytes que
 * solo sirven para desenvolver la Vault Key en esta pestaña.
 *
 * Como Verifier, está detrás de un servicio para poder sustituirlo en
 * tests: el entorno de pruebas (jsdom) no implementa Worker.
 */
@Service()
export class MasterKey {
  derive(password: string, kdf: KdfParams): Promise<Uint8Array> {
    return new Promise<Uint8Array>((resolve, reject) => {
      const worker = new Worker(new URL('./argon2.worker', import.meta.url), { type: 'module' });

      worker.onmessage = ({ data }: MessageEvent<Uint8Array>) => {
        worker.terminate();
        resolve(data);
      };

      worker.onerror = (event) => {
        worker.terminate();
        reject(new Error(event.message || 'Fallo en la derivación Argon2id'));
      };

      worker.postMessage({
        op: 'masterKey',
        password,
        salt: kdf.salt,
        memory: kdf.memory,
        time: kdf.time,
        threads: kdf.threads,
      });
    });
  }
}
