import {html, LitElement, nothing} from "lit";
import {customElement, property} from "lit/decorators.js";
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/radio-group/radio-group.js";
import "@awesome.me/webawesome/dist/components/radio/radio.js";
import "@awesome.me/webawesome/dist/components/badge/badge.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import type {FiltroEstado} from "../../../controllers";

export interface FiltroEstadoLabels {
  todos: string;
  activos: string;
  inactivos: string;
}

/**
 * Barra de herramientas para listados con filtro por estado (wa-radio-group) y botón de crear.
 *
 * @attribute new-button-text - Texto del botón de crear.
 * @attribute new-button-test-id - Valor de data-testid del botón.
 * @attribute [hide-filters] - Si está presente, oculta el grupo de filtros.
 * @event listado-create - Disparado cuando se hace clic en el botón de crear.
 * @event listado-filter-change - Disparado cuando cambia el filtro seleccionado.
 */
@customElement("listado-toolbar")
export class ListadoToolbar extends LitElement {

  @property({type: String}) newButtonText = "Nuevo";
  @property({type: String}) newButtonTestId = "btn-nuevo";
  @property({type: String}) filtro: FiltroEstado = "activos";
  @property({type: Number}) totalCount = 0;
  @property({type: Number}) activeCount = 0;
  @property({type: Number}) inactiveCount = 0;
  @property({type: String}) filterAriaLabel = "Filtrar elementos";
  @property({type: Object}) filterLabels: FiltroEstadoLabels = {
    todos: "Todos",
    activos: "Activos",
    inactivos: "Inactivos",
  };
  @property({type: Boolean, attribute: "hide-filters"}) hideFilters = false;

  override createRenderRoot() {
    return this;
  }

  private handleCreate(): void {
    this.dispatchEvent(new CustomEvent('listado-create', {
      bubbles: true,
      composed: true,
    }));
  }

  private handleFilterChange(e: Event): void {
    const value = (e.target as HTMLElement & { value?: string }).value as FiltroEstado | undefined;
    if (!value) return;
    this.filtro = value;
    this.dispatchEvent(new CustomEvent('listado-filter-change', {
      detail: { filtro: value },
      bubbles: true,
      composed: true,
    }));
  }

  private renderChip(valor: FiltroEstado, etiqueta: string, cantidad: number) {
    return html`
      <wa-radio appearance="button" value=${valor} data-testid="filtro-${valor}">
        ${etiqueta}
        <wa-badge variant="neutral" appearance="filled" pill size="s">${cantidad}</wa-badge>
      </wa-radio>
    `;
  }

  override render() {
    return html`
      <div class="wa-flank:end wa-flex-wrap-reverse wa-gap-s" style="--content-percentage: 65%;">
        ${this.hideFilters
            ? nothing
            : html`
              <wa-radio-group
                class="zi-chips"
                orientation="horizontal"
                size="s"
                aria-label=${this.filterAriaLabel}
                .value=${this.filtro}
                @change=${this.handleFilterChange}
              >
                ${this.renderChip("todos", this.filterLabels.todos, this.totalCount)}
                ${this.renderChip("activos", this.filterLabels.activos, this.activeCount)}
                ${this.renderChip("inactivos", this.filterLabels.inactivos, this.inactiveCount)}
              </wa-radio-group>`}
        <div class="wa-cluster wa-justify-content-end">
          <wa-button
            id="${this.newButtonTestId}"
            data-testid="${this.newButtonTestId}"
            variant="brand"
            appearance="accent"
            size="medium"
            @click=${this.handleCreate}
          >
            <wa-icon slot="start" name="circle-plus"></wa-icon>
            ${this.newButtonText}
          </wa-button>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "listado-toolbar": ListadoToolbar;
  }
}
