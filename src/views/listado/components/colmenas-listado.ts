import {html, LitElement, nothing} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import type {ModeloBase, Colmena} from "../../../models";
import {ApiarioModel, ColmenaModel} from "../../../models";
import {colmenaService, apiarioService} from "../../../services";
import {ROUTES} from "../../../constants";
import {dispatchNavigate} from "../../../utils";
import {FeedbackController, FirestoreController} from "../../../controllers";
import "../../components/app-confirm-dialog";
import "./listado-toolbar";
import "./listado-empty";

type FiltroColmenas = "todas" | "activas" | "inactivas";

/**
 * Componente para listar y gestionar colmenas.
 */
@customElement("colmenas-listado")
export class ColmenasListado extends LitElement {

  @property({type: String, attribute: "apiario-id"}) apiarioId = "";

  private feedback = new FeedbackController(this, { mode: "toast" });
  private task: FirestoreController<Colmena> | null = null;
  @state() private apiarios: ModeloBase[] = [];
  @state() private deletingId: string | null = null;
  @state() private colmenaPendiente: ColmenaModel | null = null;
  @state() private busqueda = "";
  @state() private filtro: FiltroColmenas = "activas";

  override createRenderRoot() {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.task = new FirestoreController(this, colmenaService, {
      autoLoad: true,
      onError: (error) => {
        console.error("Error al cargar colmenas:", error);
        this.feedback.show("Error al cargar las colmenas.", "danger");
      },
    });
    void apiarioService.getAll()
        .then((apiarios: ModeloBase[]) => {
          this.apiarios = apiarios;
        })
        .catch((error) => console.error("Error al cargar apiarios:", error));
  }

  private get apiarioActual(): ApiarioModel | undefined {
    if (!this.apiarioId) return undefined;
    return this.apiarios.find((a) => a.id === this.apiarioId) as ApiarioModel | undefined;
  }

  private handleCreate(): void {
    const apiario = this.apiarioActual;
    dispatchNavigate(this, apiario?.esActivo() ? `${ROUTES.COLMENA}/${apiario.id}` : ROUTES.COLMENA);
  }

  private handleRetry(): void {
    this.task?.loadDocuments();
  }

  private handleDelete(colmena: ModeloBase): void {
    this.colmenaPendiente = colmena as ColmenaModel;
  }

  private handleCancelDelete(): void {
    this.colmenaPendiente = null;
  }

  private async handleConfirmDelete(): Promise<void> {
    const c = this.colmenaPendiente;
    if (!c) return;
    this.colmenaPendiente = null;

    try {
      this.deletingId = c.id;
      const esReactivacion = !c.esActivo();
      if (esReactivacion) {
        await colmenaService.reactivar(c.id);
      } else {
        await colmenaService.inactivar(c.id);
      }
      await this.task!.loadDocuments();
      this.feedback.show(
          `Colmena "${c.numeroColmena}" ${esReactivacion ? 'reactivada' : 'dada de baja'} correctamente.`,
          "success"
      );
    } catch (error) {
      console.error("Error al modificar estado de la colmena:", error);
      this.feedback.show("No se pudo modificar el estado de la colmena. Intenta nuevamente.", "danger");
    } finally {
      this.deletingId = null;
    }
  }

  private handleTrasladarColmena(colmenaId: string): void {
    dispatchNavigate(this, `${ROUTES.TRASLADO}/${colmenaId}`);
  }

  private nombreApiario(apiarioId: string): string {
    const apiario = this.apiarios.find((a) => a.id === apiarioId) as ApiarioModel | undefined;
    return apiario ? apiario.nombre : "";
  }

  private filtrar(items: ModeloBase[]): ModeloBase[] {
    const q = this.busqueda.trim().toLowerCase();
    return items.filter((item) => {
      const c = item as ColmenaModel;
      if (this.filtro === "activas" && !c.esActivo()) return false;
      if (this.filtro === "inactivas" && c.esActivo()) return false;
      if (!q) return true;
      return `${c.numeroColmena} ${this.nombreApiario(c.apiarioId)}`.toLowerCase().includes(q);
    });
  }

  private mensajeSinResultados(totalEnAlcance: number): string {
    if (this.busqueda.trim() !== "") {
      return `No hay colmenas que coincidan con "${this.busqueda}".`;
    }
    if (totalEnAlcance === 0 && this.apiarioId) {
      return `No hay colmenas registradas en "${this.nombreApiario(this.apiarioId)}".`;
    }
    return this.filtro === "inactivas"
        ? "No hay colmenas inactivas."
        : "No hay colmenas activas.";
  }

  private renderChip(valor: FiltroColmenas, etiqueta: string, cantidad: number) {
    return html`
      <wa-radio
        appearance="button"
        value=${valor}
        data-testid="filtro-${valor}"
      >
        ${etiqueta}
        <wa-badge variant="neutral" appearance="filled" pill size="s">${cantidad}</wa-badge>
      </wa-radio>
    `;
  }

  private renderItem = (colmena: ModeloBase) => {
    const deleting = this.deletingId === colmena.id;
    return html`
      <colmena-card
        .colmena=${colmena}
        .apiarios=${this.apiarios}
        .deleting=${deleting}
        @delete=${(e: CustomEvent) => this.handleDelete(e.detail.colmena)}
        @trasladar=${(e: CustomEvent) => this.handleTrasladarColmena(e.detail.colmenaId)}
      ></colmena-card>
    `;
  };

  override render() {
    if (!this.task) return nothing;

    return html`
      <div class="feedback-container" aria-live="polite">
        ${this.feedback.render()}
      </div>
      ${this.task.render({
        pending: () => html`
          <listado-pending .loadingText=${"Cargando colmenas..."}></listado-pending>
        `,
        error: () => html`
          <listado-error
            .errorTitle=${"Error al cargar colmenas"}
            .errorDescription=${"No se pudieron obtener los datos. Intenta nuevamente."}
            @listado-retry=${this.handleRetry}
          ></listado-error>
        `,
        complete: (items: ModeloBase[]) => {
          if (!this.apiarioId && items.length === 0) {
            return html`
              <listado-empty
                .emptyIcon=${"cube"}
                .emptyTitle=${"No hay colmenas registradas"}
                .emptyDescription=${"Registra tu primera colmena para comenzar el seguimiento."}
                .newButtonText=${"Nueva colmena"}
                .newButtonTestId=${"btn-nueva-colmena"}
                @listado-create=${this.handleCreate}
              ></listado-empty>
            `;
          }

          const itemsEnAlcance = this.apiarioId
            ? items.filter((i) => (i as ColmenaModel).apiarioId === this.apiarioId)
            : items;
          const filtrados = this.filtrar(itemsEnAlcance);
          const activas = itemsEnAlcance.filter((i) => (i as ColmenaModel).esActivo()).length;
          const apiario = this.apiarioActual;

          return html`
            <listado-toolbar
              hide-inactive-toggle
              .newButtonText=${"Nueva colmena"}
              .newButtonTestId=${"btn-nueva-colmena"}
              @listado-create=${this.handleCreate}
            ></listado-toolbar>

            <div class="zi-filtros-barra">
              <wa-input
                class="zi-search"
                data-testid="colmenas-buscar"
                placeholder="Buscar por número o apiario..."
                with-clear
                .value=${this.busqueda}
                @input=${(e: Event) => { this.busqueda = (e.target as HTMLInputElement).value; }}
              >
                <wa-icon slot="start" name="magnifying-glass"></wa-icon>
              </wa-input>
              <wa-select
                class="zi-filtro-apiario"
                data-testid="colmenas-filtro-apiario"
                placeholder="Todos los apiarios"
                with-clear
                .value=${this.apiarioId}
                @change=${(e: Event) => { this.apiarioId = (e.target as HTMLElement & { value?: string }).value ?? ""; }}
                @wa-clear=${() => { this.apiarioId = ""; }}
              >
                <wa-icon slot="start" name="cubes-stacked"></wa-icon>
                ${this.apiarios.map((a) => {
                  const ap = a as ApiarioModel;
                  return html`<wa-option value=${ap.id} ?selected=${ap.id === this.apiarioId}>${ap.nombre}${!ap.esActivo() ? " (Inactivo)" : ""}</wa-option>`;
                })}
              </wa-select>
            </div>

            ${apiario
              ? html`
                <wa-card class="zi-card-compact zi-apiario-resumen" data-testid="apiario-contexto">
                  <div class="wa-split wa-gap-s">
                    <div class="wa-stack wa-gap-3xs zi-flex-1">
                      <div class="wa-cluster wa-gap-xs">
                        <strong>${apiario.nombre}</strong>
                        ${!apiario.esActivo()
                          ? html`<wa-badge variant="danger" appearance="accent" size="small">Inactivo</wa-badge>`
                          : nothing}
                      </div>
                      <div class="wa-cluster wa-flex-nowrap wa-gap-2xs wa-caption-s">
                        <wa-icon name="location-dot"></wa-icon>
                        <span class="wa-text-truncate">${apiario.ubicacion || "Sin ubicación"}</span>
                      </div>
                    </div>
                    <wa-button
                      data-testid="btn-volver-apiarios"
                      variant="neutral"
                      appearance="outlined"
                      size="small"
                      @click=${() => dispatchNavigate(this, ROUTES.LISTADO_APIARIOS)}
                    >
                      <wa-icon slot="start" name="arrow-left"></wa-icon>
                      Ir a apiarios
                    </wa-button>
                  </div>
                </wa-card>`
              : nothing}

            ${itemsEnAlcance.length === 0
              ? html`
                <listado-empty
                  .emptyIcon=${"cube"}
                  .emptyTitle=${"Este apiario no tiene colmenas"}
                  .emptyDescription=${"Registra una nueva colmena para asignarla a este apiario."}
                  .newButtonText=${"Nueva colmena"}
                  .newButtonTestId=${"btn-nueva-colmena"}
                  @listado-create=${this.handleCreate}
                ></listado-empty>`
              : html`
                <wa-radio-group
                  class="zi-chips"
                  orientation="horizontal"
                  size="s"
                  aria-label="Filtrar colmenas"
                  .value=${this.filtro}
                  @change=${(e: Event) => {
                    this.filtro = (e.target as HTMLElement & { value: FiltroColmenas }).value;
                  }}
                >
                  ${this.renderChip("todas", "Todas", itemsEnAlcance.length)}
                  ${this.renderChip("activas", "Activas", activas)}
                  ${this.renderChip("inactivas", "Inactivas", itemsEnAlcance.length - activas)}
                </wa-radio-group>

                ${filtrados.length === 0
                  ? html`<p class="wa-text-center wa-color-text-quiet zi-empty-msg" data-testid="colmenas-sin-resultados">
                           ${this.mensajeSinResultados(itemsEnAlcance.length)}
                         </p>`
                  : html`<div class="wa-grid wa-align-items-start zi-grid">${filtrados.map(this.renderItem)}</div>`}`}
          `;
        },
      })}
      <app-confirm-dialog
        ?open=${Boolean(this.colmenaPendiente)}
        label=${this.colmenaPendiente && !this.colmenaPendiente.esActivo() ? "Reactivar colmena" : "Inactivar colmena"}
        message=${this.colmenaPendiente
          ? (!this.colmenaPendiente.esActivo()
            ? `¿Estás seguro de reactivar la colmena "${this.colmenaPendiente.numeroColmena}"?`
            : `¿Estás seguro de dar de baja la colmena "${this.colmenaPendiente.numeroColmena}"? Las inspecciones históricas se preservarán.`)
          : ""}
        confirm-label=${this.colmenaPendiente && !this.colmenaPendiente.esActivo() ? "Reactivar" : "Inactivar"}
        confirm-variant=${this.colmenaPendiente && !this.colmenaPendiente.esActivo() ? "brand" : "danger"}
        @confirm=${this.handleConfirmDelete}
        @cancel=${this.handleCancelDelete}
      ></app-confirm-dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "colmenas-listado": ColmenasListado;
  }
}