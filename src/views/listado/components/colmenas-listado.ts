import {html, LitElement, nothing} from "lit";
import {customElement, state} from "lit/decorators.js";
import type {ModeloBase, Colmena} from "../../../models";
import {ApiarioModel, ColmenaModel} from "../../../models";
import {colmenaService, apiarioService} from "../../../services";
import {ROUTES} from "../../../constants";
import {dispatchNavigate} from "../../../utils";
import {FeedbackController, FirestoreController} from "../../../controllers";
import "./listado-toolbar";
import "./listado-empty";

type FiltroColmenas = "todas" | "activas" | "inactivas";

/**
 * Componente para listar y gestionar colmenas.
 */
@customElement("colmenas-listado")
export class ColmenasListado extends LitElement {

  private feedback = new FeedbackController(this);
  private task: FirestoreController<Colmena> | null = null;
  @state() private apiarios: ModeloBase[] = [];
  @state() private deletingId: string | null = null;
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

  private handleCreate(): void {
    dispatchNavigate(this, ROUTES.COLMENA);
  }

  private handleRetry(): void {
    this.task?.loadDocuments();
  }

  private async handleDelete(colmena: ModeloBase): Promise<void> {
    const c = colmena as ColmenaModel;
    const confirmAction = window.confirm(
        !c.esActivo()
            ? `¿Estás seguro de reactivar la colmena "${c.numeroColmena}"?`
            : `¿Estás seguro de dar de baja la colmena "${c.numeroColmena}"? Las inspecciones históricas se preservarán.`
    );
    if (!confirmAction) return;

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

  private mensajeSinResultados(): string {
    if (this.busqueda.trim() !== "") {
      return `No hay colmenas que coincidan con "${this.busqueda}".`;
    }
    return this.filtro === "inactivas"
        ? "No hay colmenas inactivas."
        : "No hay colmenas activas.";
  }

  private renderChip(valor: FiltroColmenas, etiqueta: string, cantidad: number) {
    return html`
      <button
        type="button"
        class="zi-chip"
        data-testid="filtro-${valor}"
        aria-pressed=${this.filtro === valor ? "true" : "false"}
        @click=${() => { this.filtro = valor; }}
      >
        ${etiqueta} <span class="zi-chip__n">${cantidad}</span>
      </button>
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

    return this.task.render({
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
        if (items.length === 0) {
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

        const filtrados = this.filtrar(items);
        const activas = items.filter((i) => (i as ColmenaModel).esActivo()).length;

        return html`
          <listado-toolbar
            hide-inactive-toggle
            .newButtonText=${"Nueva colmena"}
            .newButtonTestId=${"btn-nueva-colmena"}
            @listado-create=${this.handleCreate}
          ></listado-toolbar>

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

          <div class="zi-chips" role="group" aria-label="Filtrar colmenas">
            ${this.renderChip("todas", "Todas", items.length)}
            ${this.renderChip("activas", "Activas", activas)}
            ${this.renderChip("inactivas", "Inactivas", items.length - activas)}
          </div>

          ${filtrados.length === 0
            ? html`<p class="zi-sin-resultados" data-testid="colmenas-sin-resultados">
                     ${this.mensajeSinResultados()}
                   </p>`
            : html`<div class="zi-grid">${filtrados.map(this.renderItem)}</div>`}
        `;
      },
    });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "colmenas-listado": ColmenasListado;
  }
}