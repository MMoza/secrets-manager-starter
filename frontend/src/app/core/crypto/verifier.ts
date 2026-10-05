import { Service, inject } from '@angular/core';
import type { KdfParams } from '../../shared/models/auth.models';

/**
 * Lanza la derivación del verificador en un Web Worker por operación
 * (ADR-004): cada login crea su worker, espera el resultado y lo
 * termina, así no hay estado criptográfico vivo entre peticiones.
 *
 * Detrás de un servicio para poder sustituirlo en tests: el entorno de
 * pruebas (jsdom) no implementa Worker.
 */
@Service()
export class Verifier {
  derive(password: string, kdf: KdfParams): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const worker = new Worker(new URL('./argon2.worker', import.meta.url), { type: 'module' });

      worker.onmessage = ({ data }: MessageEvent<string>) => {
        worker.terminate();
        resolve(data);
      };

      worker.onerror = (event) => {
        worker.terminate();
        reject(new Error(event.message || 'Fallo en la derivación Argon2id'));
      };

      worker.postMessage({
        op: 'verifier',
        password,
        salt: kdf.salt,
        memory: kdf.memory,
        time: kdf.time,
        threads: kdf.threads,
      });
    });
  }
}
