import {html, LitElement, nothing} from "lit";
import {customElement, state} from "lit/decorators.js";
import {ROUTES} from "../../../constants";
import {dispatchNavigate, intentarOffline} from "../../../utils";
import "../../components/app-confirm-dialog";
import {FeedbackController, FirestoreController, ListadoController, type FiltroEstado} from "../../../controllers";
import "./listado-toolbar";
import "./listado-empty";
import type {ModeloBase} from "../../../models";
import {apiarioService, colmenaService} from "../../../services";
import {ApiarioModel, ColmenaModel, type Apiario} from "../../../models";

/**
 * Componente para listar y gestionar apiarios.
 */
@customElement("apiarios-listado")
export class ApiariosListado extends LitElement {

    private feedback = new FeedbackController(this, { mode: "toast" });
    private task: FirestoreController<Apiario> | null = null;
    private listado = new ListadoController(this);
    @state() private deletingId: string | null = null;
    @state() private apiarioPendiente: ApiarioModel | null = null;
    @state() private colmenas: ModeloBase[] = [];
    @state() private busqueda = "";

    override createRenderRoot() {
        return this;
    }

    override connectedCallback(): void {
        super.connectedCallback();
        this.task = new FirestoreController(this, apiarioService, {
            autoLoad: true,
            onError: (error) => {
                console.error("Error al cargar apiarios:", error);
                this.feedback.show("Error al cargar los apiarios.", "danger");
            },
        });
        void colmenaService.getAll()
            .then((colmenas) => {
                this.colmenas = colmenas;
            })
            .catch((error) => console.error("Error al cargar colmenas:", error));
    }

    private handleCreate(): void {
        dispatchNavigate(this, ROUTES.APIARIO);
    }

    private handleRetry(): void {
        this.task?.loadDocuments();
    }

    private contarColmenas(apiarioId: string): number {
        return this.colmenas.filter((c) => {
            const col = c as ColmenaModel;
            return col.apiarioId === apiarioId && col.esActivo();
        }).length;
    }

    private filtrarPorBusqueda(items: ModeloBase[]): ModeloBase[] {
        const q = this.busqueda.trim().toLowerCase();
        if (!q) return items;
        return items.filter((item) => {
            const a = item as ApiarioModel;
            return `${a.nombre} ${a.ubicacionTexto()}`.toLowerCase().includes(q);
        });
    }

    private handleFilterChange(e: CustomEvent<{ filtro: FiltroEstado }>): void {
        this.listado.setFiltro(e.detail.filtro);
    }

    private mensajeSinResultados(): string {
        if (this.busqueda.trim() !== "") {
            return `No hay apiarios que coincidan con "${this.busqueda}".`;
        }
        return this.listado.filtro === "inactivos"
            ? "No hay apiarios inactivos."
            : "No hay apiarios activos.";
    }

    private handleDelete(apiario: ModeloBase): void {
        this.apiarioPendiente = apiario as ApiarioModel;
    }

    private handleCancelDelete(): void {
        this.apiarioPendiente = null;
    }

    private async handleConfirmDelete(): Promise<void> {
        const apiario = this.apiarioPendiente;
        if (!apiario) return;
        this.apiarioPendiente = null;

        try {
            this.deletingId = apiario.id;
            const esReactivacion = !apiario.esActivo();

            const mostrarFeedback = async () => {
                await this.task!.loadDocuments();
                this.feedback.show(
                    `Apiario "${apiario.nombre}" ${esReactivacion ? 'reactivado' : 'dado de baja'} correctamente.`,
                    "success"
                );
            };
            const mostrarGuardadoLocal = async () => {
                await this.task!.loadDocuments();
                this.feedback.show(
                    `Apiario "${apiario.nombre}" ${esReactivacion ? 'reactivado' : 'dado de baja'} localmente. Pendiente de sincronización al recuperar señal.`,
                    "warning"
                );
            };

            if (esReactivacion) {
                await intentarOffline(
                    () => apiarioService.reactivar(apiario.id),
                    mostrarGuardadoLocal,
                    mostrarFeedback
                );
            } else {
                await intentarOffline(
                    () => apiarioService.inactivar(apiario.id),
                    mostrarGuardadoLocal,
                    mostrarFeedback
                );
            }
        } catch (error) {
            console.error("Error al modificar estado del apiario:", error);
            const message = error instanceof Error && error.message
                ? error.message
                : "No se pudo modificar el estado del apiario. Intenta nuevamente.";
            this.feedback.show(message, "danger");
        } finally {
            this.deletingId = null;
        }
    }

    private handleVerColmenas(apiario: ModeloBase): void {
        dispatchNavigate(this, `${ROUTES.LISTADO_COLMENAS}/${apiario.id}`);
    }

    private renderItem = (apiario: ModeloBase) => {
        const deleting = this.deletingId === apiario.id;
        return html`
            <apiario-card
                    .apiario=${apiario as ApiarioModel}
                    .colmenasCount=${this.contarColmenas(apiario.id)}
                    .deleting=${deleting}
                    @delete=${(e: CustomEvent) => this.handleDelete(e.detail.apiario)}
                    @ver-colmenas=${(e: CustomEvent) => this.handleVerColmenas(e.detail.apiario)}
            ></apiario-card>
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
                    <listado-pending .loadingText= ${"Cargando apiarios..."}></listado-pending>
                `,
                error: () => html`
                    <listado-error
                            .errorTitle= ${"Error al cargar apiarios"}
                            .errorDescription= ${"No se pudieron obtener los datos. Intenta nuevamente."}
                            @listado-retry=${this.handleRetry}
                    ></listado-error>
                `,
                complete: (items: ModeloBase[]) => {
                    if (items.length === 0) {
                        return html`
                            <listado-empty
                                .emptyIcon=${"cubes-stacked"}
                                .emptyTitle=${"No hay apiarios registrados"}
                                .emptyDescription=${"Crea tu primer apiario para comenzar a gestionarlo."}
                                .newButtonText=${"Nuevo apiario"}
                                .newButtonTestId=${"btn-nuevo-apiario"}
                                @listado-create=${this.handleCreate}
                            ></listado-empty>
                        `;
                    }

                    const counts = this.listado.getCounts(items);
                    const filtrados = this.filtrarPorBusqueda(this.listado.getFilteredItems(items));

                    return html`
                        <listado-toolbar
                            .newButtonText=${"Nuevo apiario"}
                            .newButtonTestId=${"btn-nuevo-apiario"}
                            .filtro=${this.listado.filtro}
                            .totalCount=${counts.total}
                            .activeCount=${counts.activos}
                            .inactiveCount=${counts.inactivos}
                            .filterAriaLabel=${"Filtrar apiarios"}
                            .filterLabels=${{ todos: "Todos", activos: "Activos", inactivos: "Inactivos" }}
                            @listado-create=${this.handleCreate}
                            @listado-filter-change=${this.handleFilterChange}
                        ></listado-toolbar>

                        <wa-input
                                class="zi-search"
                                data-testid="apiarios-buscar"
                                placeholder="Buscar apiario o ubicación..."
                                with-clear
                                .value=${this.busqueda}
                                @input=${(e: Event) => {
                                    this.busqueda = (e.target as HTMLInputElement).value;
                                }}
                        >
                            <wa-icon slot="start" name="magnifying-glass"></wa-icon>
                        </wa-input>

                        ${filtrados.length === 0
                                ? html`<p class="wa-text-center wa-color-text-quiet zi-empty-msg" data-testid="apiarios-sin-resultados">
                                    ${this.mensajeSinResultados()}
                                </p>`
                                : html`
                                    <div class="wa-grid wa-align-items-start zi-grid">
                                        ${filtrados.map(this.renderItem)}
                                    </div>`}
                    `;
                },
            })}
            <app-confirm-dialog
                ?open=${Boolean(this.apiarioPendiente)}
                label=${this.apiarioPendiente && !this.apiarioPendiente.esActivo() ? "Reactivar apiario" : "Inactivar apiario"}
                message=${this.apiarioPendiente
                    ? (!this.apiarioPendiente.esActivo()
                        ? `¿Estás seguro de reactivar el apiario "${this.apiarioPendiente.nombre}"?`
                        : `¿Estás seguro de dar de baja el apiario "${this.apiarioPendiente.nombre}"? Las colmenas e inspecciones asociadas se preservarán.`)
                    : ""}
                confirm-label=${this.apiarioPendiente && !this.apiarioPendiente.esActivo() ? "Reactivar" : "Inactivar"}
                confirm-variant=${this.apiarioPendiente && !this.apiarioPendiente.esActivo() ? "brand" : "danger"}
                @confirm=${this.handleConfirmDelete}
                @cancel=${this.handleCancelDelete}
            ></app-confirm-dialog>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "apiarios-listado": ApiariosListado;
    }
}
