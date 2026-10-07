import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Icon } from './icon';

/**
 * Botón de información con tooltip (ADR-018.5): el texto lo aporta
 * quien lo usa vía ng-content y se muestra con clic — accesible con
 * teclado vía `aria-expanded`/`aria-describedby` — o al pasar el ratón,
 * que es el extra natural. El contenido vive en el DOM con
 * `role="tooltip"` para que la descripción también llegue al lector
 * de pantalla cuando está oculto.
 */
@Component({
  selector: 'app-info-tip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <span class="info-tip-wrap">
      <button
        type="button"
        class="btn btn-quiet btn-sm info-tip-btn"
        [attr.aria-label]="label()"
        [attr.aria-expanded]="open()"
        [attr.aria-describedby]="open() ? tipId : null"
        (click)="open.update((value) => !value)"
      >
        <app-icon name="info" [size]="16" />
      </button>
      <span role="tooltip" [id]="tipId" [hidden]="!open()" class="info-tip">
        <ng-content />
      </span>
    </span>
  `,
  styles: `
    .info-tip-wrap {
      position: relative;
      display: inline-flex;
    }

    .info-tip {
      position: absolute;
      top: calc(100% + var(--space-1));
      left: 0;
      z-index: 40;
      width: max-content;
      max-width: 16rem;
      padding: var(--space-2) var(--space-3);
      font-size: var(--text-small);
      line-height: var(--leading-normal);
      color: var(--color-text-secondary);
      text-align: left;
      background: var(--color-surface-elevated);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }

    .info-tip-wrap:hover .info-tip[hidden] {
      display: block;
    }
  `,
})
export class InfoTip {
  /** Nombre accesible del botón: describe la acción, no el contenido. */
  readonly label = input('Más información');

  readonly open = signal(false);

  /** Id único por instancia para enlazar aria-describedby. */
  private static sequence = 0;
  readonly tipId = `info-tip-${++InfoTip.sequence}`;
}
