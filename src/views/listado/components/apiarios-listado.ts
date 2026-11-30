import {html, LitElement, nothing} from "lit";
import {customElement, state} from "lit/decorators.js";
import {ROUTES} from "../../../constants";
import {dispatchNavigate} from "../../../utils";
import {FeedbackController, FirestoreController, ListadoController} from "../../../controllers";
import type {ListadoLayoutConfig} from "./listado-layout";
import type {ModeloBase} from "../../../models";
import {apiarioService, colmenaService} from "../../../services";
import {ApiarioModel, ColmenaModel, type Apiario} from "../../../models";

/**
 * Componente para listar y gestionar apiarios.
 */
@customElement("apiarios-listado")
export class ApiariosListado extends LitElement {

    private feedback = new FeedbackController(this);
    private task: FirestoreController<Apiario> | null = null;
    private listado = new ListadoController(this);
    @state() private deletingId: string | null = null;
    @state() private colmenas: ModeloBase[] = [];
    @state() private busqueda = "";

    private readonly layoutConfig: ListadoLayoutConfig = {
        emptyIcon: "cubes-stacked",
        emptyTitle: "No hay apiarios registrados",
        emptyDescription: "Crea tu primer apiario para comenzar a gestionarlo.",
        noActiveText: "No hay apiarios activos.",
        newButtonText: "Nuevo apiario",
        newButtonTestId: "btn-nuevo-apiario",
        showInactiveLabel: "Mostrar inactivos",
        showInactiveHint: "Incluye apiarios dados de baja",
    };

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
            return `${a.nombre} ${a.ubicacion}`.toLowerCase().includes(q);
        });
    }

    private handleToggleInactive(e: CustomEvent): void {
        this.listado.toggleInactive(e.detail.showInactive);
    }

    private async handleDelete(apiario: ModeloBase): Promise<void> {
        const a = apiario as ApiarioModel;
        const confirmAction = window.confirm(
            !a.esActivo()
                ? `¿Estás seguro de reactivar el apiario "${a.nombre}"?`
                : `¿Estás seguro de dar de baja el apiario "${a.nombre}"? Las colmenas e inspecciones asociadas se preservarán.`
        );
        if (!confirmAction) return;

        try {
            this.deletingId = a.id;
            const esReactivacion = !a.esActivo();
            if (esReactivacion) {
                await apiarioService.reactivar(a.id);
            } else {
                await apiarioService.inactivar(a.id);
            }
            await this.task!.loadDocuments();
            this.feedback.show(
                `Apiario "${a.nombre}" ${esReactivacion ? 'reactivado' : 'dado de baja'} correctamente.`,
                "success"
            );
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
                    .apiario=${apiario}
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
                    const filtrados = this.filtrarPorBusqueda(this.listado.getFilteredItems(items));
                    const buscando = this.busqueda.trim() !== "";

                    return html`
                        ${items.length > 0
                                ? html`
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
                                    </wa-input>`
                                : nothing}

                        ${buscando && filtrados.length === 0
                                ? html`<p class="zi-sin-resultados" data-testid="apiarios-sin-resultados">
                                    No hay apiarios que coincidan con "${this.busqueda}".
                                </p>`
                                : html`
                                    <listado-layout
                                            .config=${this.layoutConfig}
                                            .totalItems=${items.length}
                                            .filteredItems=${filtrados}
                                            .showInactive=${this.listado.mostrarInactivos}
                                            .renderItem=${this.renderItem}
                                            @listado-create=${this.handleCreate}
                                            @listado-toggle-inactive=${this.handleToggleInactive}
                                    ></listado-layout>`}
                    `;
                },
            })}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "apiarios-listado": ApiariosListado;
    }
}
