/**
 * Modelos del contrato openapi.yaml de autenticación. Son solo tipos:
 * la validación y el cifrado viven en el servidor y en core/crypto.
 */

/** Salt (≥128 bits) y parámetros Argon2id de una ruta de derivación (ADR-004). */
export interface KdfParams {
  /** Salt aleatorio en base64 */
  salt: string;
  /** Argon2id m en KiB */
  memory: number;
  /** Argon2id t (iteraciones de tiempo) */
  time: number;
  /** Argon2id p (paralelismo) */
  threads: number;
}

/** Campo cifrado con AES-256-GCM (ADR-005): {v, alg, iv, ct}. */
export interface Envelope {
  v: 1;
  alg: 'A256GCM';
  iv: string;
  ct: string;
}

/** POST /api/auth/prelogin */
export interface PreloginResponse {
  authKdf: KdfParams;
}

/** POST /api/auth/login y GET /api/auth/session */
export interface SessionResponse {
  email: string;
  encKdf: KdfParams;
  wrappedVaultKey: Envelope;
}

/** Cuerpo de POST /api/auth/login: el verificador nunca es la Master Password. */
export interface LoginRequest {
  email: string;
  verifier: string;
}

/** Cuerpo de POST /api/auth/register: todo el material lo genera el cliente (ADR-004). */
export interface RegisterRequest {
  email: string;
  authKdf: KdfParams;
  verifier: string;
  encKdf: KdfParams;
  wrappedVaultKey: Envelope;
}

/** Errores de la API como problem+json (RFC 9457). */
export interface Problem {
  type?: string;
  title: string;
  status: number;
  detail?: string;
}
