import {html, LitElement, nothing, type TemplateResult} from "lit";
import {customElement, property} from "lit/decorators.js";
import type {FiltroEstado} from "../../../controllers";
import "./listado-empty";
import "./listado-toolbar";
import type {FiltroEstadoLabels} from "./listado-toolbar";

export interface ListadoLayoutConfig {
  /** Icono para el estado vacío. */
  emptyIcon: string;
  /** Título cuando no hay items en absoluto. */
  emptyTitle: string;
  /** Descripción cuando no hay items en absoluto. */
  emptyDescription: string;
  /** Texto cuando no hay items activos. */
  noActiveText: string;
  /** Texto cuando no hay items inactivos/anulados. */
  noInactiveText: string;
  /** data-testid opcional del mensaje sin resultados. */
  noResultsTestId?: string;
  /** Texto del botón de crear. */
  newButtonText: string;
  /** data-testid del botón de crear. */
  newButtonTestId: string;
  /** Etiqueta accesible del grupo de filtros. */
  filterAriaLabel: string;
  /** Etiquetas para los botones de filtro (todos, activos, inactivos). */
  filterLabels: FiltroEstadoLabels;
}

/**
 * Componente que encapsula la lógica de render compartido entre listados:
 * estado vacío total, sin resultados para el filtro, y caso normal con toolbar + items.
 *
 * El componente padre pasa los items filtrados y una función renderItem;
 * este componente decide qué rama mostrar y renderiza los items en el caso normal.
 *
 * @event listado-create - Disparado cuando se hace clic en el botón de crear.
 * @event listado-filter-change - Disparado cuando cambia el filtro de estado.
 */
@customElement("listado-layout")
export class ListadoLayout extends LitElement {

  @property({type: Object}) config: ListadoLayoutConfig | null = null;

  /** Items filtrados según el filtro seleccionado. */
  @property({type: Array}) filteredItems: unknown[] = [];

  /** Total de items sin filtrar. */
  @property({type: Number}) totalItems = 0;

  /** Cantidad de items activos sin filtrar. */
  @property({type: Number}) activeItems = 0;

  /** Filtro de estado activo. */
  @property({type: String}) filtro: FiltroEstado = "activos";

  /** Función que recibe un item y devuelve su template. */
  @property({type: Function}) renderItem: ((item: unknown) => TemplateResult) | null = null;

  override createRenderRoot() {
    return this;
  }

  private handleCreate(): void {
    this.dispatchEvent(new CustomEvent('listado-create', {
      bubbles: true,
      composed: true,
    }));
  }

  private handleFilterChange(e: CustomEvent<{ filtro: FiltroEstado }>): void {
    this.filtro = e.detail.filtro;
    this.dispatchEvent(new CustomEvent('listado-filter-change', {
      detail: { filtro: e.detail.filtro },
      bubbles: true,
      composed: true,
    }));
  }

  override render() {
    if (!this.config) return nothing;

    const {
      emptyIcon,
      emptyTitle,
      emptyDescription,
      noActiveText,
      noInactiveText,
      noResultsTestId,
      newButtonText,
      newButtonTestId,
      filterAriaLabel,
      filterLabels,
    } = this.config;

    // Si no hay items en absoluto, mostrar estado vacío
    if (this.totalItems === 0) {
      return html`
        <listado-empty
          .emptyIcon=${emptyIcon}
          .emptyTitle=${emptyTitle}
          .emptyDescription=${emptyDescription}
          .newButtonText=${newButtonText}
          .newButtonTestId=${newButtonTestId}
          @listado-create=${this.handleCreate}
        ></listado-empty>
      `;
    }

    const inactiveItems = Math.max(0, this.totalItems - this.activeItems);

    return html`
      <listado-toolbar
        .newButtonText=${newButtonText}
        .newButtonTestId=${newButtonTestId}
        .filtro=${this.filtro}
        .totalCount=${this.totalItems}
        .activeCount=${this.activeItems}
        .inactiveCount=${inactiveItems}
        .filterAriaLabel=${filterAriaLabel}
        .filterLabels=${filterLabels}
        @listado-create=${this.handleCreate}
        @listado-filter-change=${this.handleFilterChange}
      ></listado-toolbar>
      ${this.filteredItems.length === 0
        ? html`
          <p class="wa-text-center wa-color-text-quiet zi-empty-msg" data-testid=${noResultsTestId || nothing}>
            ${this.filtro === "inactivos" ? noInactiveText : noActiveText}
          </p>`
        : html`
          <div class="wa-grid wa-align-items-start zi-grid">
            ${this.filteredItems.map((item) => this.renderItem!(item))}
          </div>`}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "listado-layout": ListadoLayout;
  }
}
