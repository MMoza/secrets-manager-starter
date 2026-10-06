import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuditApi } from '../../core/audit/audit-api';
import { errorMessage } from '../../core/http/error-message';
import type { AuditEvent, AuditLogItem } from '../../shared/models/audit.models';
import { Icon } from '../../shared/ui/icon';

/** Eventos por página: el contrato admite hasta 100 (ADR-016). */
const PAGE_SIZE = 20;

const EVENT_LABELS: Record<AuditEvent, string> = {
  LoginSucceeded: 'Inicio de sesión correcto',
  LoginFailed: 'Inicio de sesión fallido',
  SecretCreated: 'Secreto creado',
  SecretUpdated: 'Secreto actualizado',
  SecretDeleted: 'Secreto eliminado',
};

/**
 * Ruta /audit (ADR-016.5): tabla con fecha, evento en español,
 * recurso e IP, y paginación sobre GET /api/audit. Solo metadata —
 * aquí no se descifra nada, por eso es visible con la sesión abierta
 * aunque el vault esté bloqueado.
 */
@Component({
  selector: 'app-audit',
  imports: [DatePipe, Icon],
  templateUrl: './audit.html',
  styleUrl: './audit.css',
})
export class Audit {
  private readonly api = inject(AuditApi);

  protected readonly items = signal<AuditLogItem[]>([]);
  protected readonly page = signal(1);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  protected readonly isFirst = computed(() => this.page() <= 1);
  protected readonly isLast = computed(() => this.page() >= this.totalPages());

  constructor() {
    void this.load(1);
  }

  protected eventLabel(event: AuditEvent): string {
    return EVENT_LABELS[event] ?? event;
  }

  /** resourceType + id corto; «—» en los eventos de login (context NULL). */
  protected resourceLabel(item: AuditLogItem): string {
    const context = item.context;
    if (!context?.resourceId) {
      return '—';
    }

    return `${context.resourceType} ${context.resourceId.slice(0, 8)}…`;
  }

  protected prev(): void {
    if (!this.isFirst() && !this.loading()) {
      void this.load(this.page() - 1);
    }
  }

  protected next(): void {
    if (!this.isLast() && !this.loading()) {
      void this.load(this.page() + 1);
    }
  }

  private async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const result = await firstValueFrom(this.api.list({ page, pageSize: PAGE_SIZE }));
      this.items.set(result.items);
      this.page.set(result.page);
      this.total.set(result.total);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo cargar la auditoría.'));
    } finally {
      this.loading.set(false);
    }
  }
}
