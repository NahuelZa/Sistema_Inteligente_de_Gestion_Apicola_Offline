import {html, LitElement, nothing} from "lit";
import {customElement, state} from "lit/decorators.js";
import type {ModeloBase} from "../../../models";
import type {Inspeccion} from "../../../models";
import {inspeccionService, colmenaService, apiarioService} from "../../../services";
import {ROUTES} from "../../../constants";
import {dispatchNavigate, intentarOffline} from "../../../utils";
import {FeedbackController, FirestoreController, ListadoController, type FiltroEstado} from "../../../controllers";
import "./listado-layout";
import type {ListadoLayoutConfig} from "./listado-layout";
import "../../components/app-prompt-dialog";

/**
 * Componente para listar y gestionar inspecciones.
 */
@customElement("inspecciones-listado")
export class InspeccionesListado extends LitElement {

  private feedback = new FeedbackController(this, { mode: "toast" });
  private task: FirestoreController<Inspeccion> | null = null;
  private listado = new ListadoController(this);
  @state() private colmenas: ModeloBase[] = [];
  @state() private apiarios: ModeloBase[] = [];
  @state() private deletingId: string | null = null;
  @state() private inspeccionPendiente: ModeloBase | null = null;

  private readonly layoutConfig: ListadoLayoutConfig = {
    emptyIcon: "clipboard-check",
    emptyTitle: "No hay inspecciones registradas",
    emptyDescription: "Registra la primera revisión sanitaria de tus colmenas en campo.",
    noActiveText: "No hay inspecciones activas.",
    noInactiveText: "No hay inspecciones anuladas.",
    noResultsTestId: "inspecciones-sin-resultados",
    newButtonText: "Nueva inspección",
    newButtonTestId: "btn-nueva-inspeccion",
    filterAriaLabel: "Filtrar inspecciones",
    filterLabels: {
      todos: "Todas",
      activos: "Activas",
      inactivos: "Anuladas",
    },
  };

  override createRenderRoot() {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.task = new FirestoreController(this, inspeccionService, {
      autoLoad: true,
      onError: (error) => {
        console.error("Error al cargar inspecciones:", error);
        this.feedback.show("Error al cargar las inspecciones.", "danger");
      },
    });
    void Promise.all([colmenaService.getAll(), apiarioService.getAll()])
      .then(([colmenas, apiarios]) => {
        this.colmenas = colmenas;
        this.apiarios = apiarios;
      })
      .catch((error) => console.error("Error al cargar datos:", error));
  }

  private handleCreate(): void {
    dispatchNavigate(this, ROUTES.INSPECCION);
  }

  private handleRetry(): void {
    this.task?.loadDocuments();
  }

  private handleFilterChange(e: CustomEvent<{ filtro: FiltroEstado }>): void {
    this.listado.setFiltro(e.detail.filtro);
  }

  private handleRequestAnular(inspeccion: ModeloBase): void {
    this.inspeccionPendiente = inspeccion;
  }

  private handleCancelAnular(): void {
    this.inspeccionPendiente = null;
  }

  private async handleConfirmAnular(e: CustomEvent<{ value: string }>): Promise<void> {
    const inspeccion = this.inspeccionPendiente;
    if (!inspeccion) return;
    this.inspeccionPendiente = null;
    await this.handleAnularInspeccion(inspeccion, e.detail.value);
  }

  private async handleAnularInspeccion(inspeccion: ModeloBase, motivo: string): Promise<void> {
    try {
      this.deletingId = inspeccion.id;

      const mostrarFeedback = async () => {
        await this.task!.loadDocuments();
        this.feedback.show("Inspección anulada correctamente. El registro histórico se preservó.", "success");
      };
      const mostrarGuardadoLocal = async () => {
        await this.task!.loadDocuments();
        this.feedback.show(
          "Inspección anulada localmente. Pendiente de sincronización al recuperar señal.",
          "warning"
        );
      };

      await intentarOffline(
        () => inspeccionService.anularInspeccion(inspeccion.id, motivo),
        mostrarGuardadoLocal,
        mostrarFeedback
      );
    } catch (error) {
      console.error("Error al anular inspección:", error);
      this.feedback.show("No se pudo anular la inspección. Intenta nuevamente.", "danger");
    } finally {
      this.deletingId = null;
    }
  }

  private renderItem = (inspeccion: ModeloBase) => {
    const deleting = this.deletingId === inspeccion.id;
    return html`
      <inspeccion-card
        .inspeccion=${inspeccion}
        .colmenas=${this.colmenas}
        .apiarios=${this.apiarios}
        .deleting=${deleting}
        @anular=${(e: CustomEvent) => this.handleRequestAnular(e.detail.inspeccion)}
      ></inspeccion-card>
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
          <listado-pending .loadingText=${"Cargando historial de inspecciones..."}></listado-pending>
        `,
        error: () => html`
          <listado-error
            .errorTitle=${"Error al cargar inspecciones"}
            .errorDescription=${"No se pudieron obtener los datos. Intenta nuevamente."}
            @listado-retry=${this.handleRetry}
          ></listado-error>
        `,
        complete: (items: ModeloBase[]) => {
          const counts = this.listado.getCounts(items);
          const filtrados = this.listado.getFilteredItems(items);

          return html`
            <listado-layout
              .config=${this.layoutConfig}
              .totalItems=${counts.total}
              .activeItems=${counts.activos}
              .filteredItems=${filtrados}
              .filtro=${this.listado.filtro}
              .renderItem=${this.renderItem}
              @listado-create=${this.handleCreate}
              @listado-filter-change=${this.handleFilterChange}
            ></listado-layout>
          `;
        },
      })}
      <app-prompt-dialog
        ?open=${Boolean(this.inspeccionPendiente)}
        label="Anular inspección"
        field-label="Motivo de la anulación"
        placeholder="Escribí el motivo de la anulación..."
        confirm-label="Anular"
        confirm-variant="danger"
        @confirm=${this.handleConfirmAnular}
        @cancel=${this.handleCancelAnular}
      ></app-prompt-dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "inspecciones-listado": InspeccionesListado;
  }
}
