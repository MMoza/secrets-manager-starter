import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { AuditLogPage } from '../../shared/models/audit.models';

const BASE = '/api';

/**
 * Acceso HTTP a GET /api/audit (openapi, ADR-016): eventos del
 * usuario autenticado, más recientes primero. El servicio solo conoce
 * la ruta; el pintado y la paginación viven en la feature de audit.
 */
@Service()
export class AuditApi {
  private readonly http = inject(HttpClient);

  list(query: { page: number; pageSize: number }) {
    return this.http.get<AuditLogPage>(`${BASE}/audit`, {
      params: { page: query.page, pageSize: query.pageSize },
    });
  }
}
