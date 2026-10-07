import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type {
  LoginRequest,
  PreloginResponse,
  RegisterRequest,
  SessionResponse,
} from '../../shared/models/auth.models';

const BASE = '/api/auth';

/**
 * Acceso HTTP a los endpoints de autenticación de openapi.yaml.
 * Este servicio es el único que conoce las rutas; la lógica de sesión
 * vive en Auth.
 */
@Service()
export class AuthApi {
  private readonly http = inject(HttpClient);

  /** Paso 1 del login en dos pasos (ADR-002): params KDF del email. */
  prelogin(email: string) {
    return this.http.post<PreloginResponse>(`${BASE}/prelogin`, { email });
  }

  /** Paso 2: el servidor verifica el verificador y crea la sesión. */
  login(payload: LoginRequest) {
    return this.http.post<SessionResponse>(`${BASE}/login`, payload);
  }

  /** Crea la cuenta con el material ya derivado en cliente (201 sin cuerpo). */
  register(payload: RegisterRequest) {
    return this.http.post<void>(`${BASE}/register`, payload);
  }

  /** Sesión vigente al cargar la app (201→200 o 401). */
  session() {
    return this.http.get<SessionResponse>(`${BASE}/session`);
  }

  /** Idempotente: siempre 204 aunque no hubiera sesión. */
  logout() {
    return this.http.post<void>(`${BASE}/logout`, null, { observe: 'response' });
  }
}
