import {html, LitElement, nothing} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import type {ApiarioModel, ColmenaModel} from "../../../models";
import {toLocalIsoDateTime} from "../../../utils";
import "../../components/traslado-timeline";

/**
 * Fila de colmena para el listado.
 * Recibe los datos por propiedades y avisa lo que hace el usuario por eventos
 * ("delete" y "trasladar"). No consulta ningún servicio, salvo el historial
 * de traslados, que carga su propio componente.
 */
@customElement("colmena-card")
export class ColmenaCard extends LitElement {
    @property({ type: Object }) colmena!: ColmenaModel;
    @property({ type: Array }) apiarios: ApiarioModel[] = [];
    @property({ type: Boolean }) deleting = false;
    @state() private historialAbierto = false;

    override createRenderRoot() {
        return this;
    }

    private handleDelete() {
        this.dispatchEvent(
            new CustomEvent("delete", {
                detail: { colmena: this.colmena },
                bubbles: true,
                composed: true,
            })
        );
    }

    private handleTrasladar() {
        this.dispatchEvent(
            new CustomEvent("trasladar", {
                detail: { colmenaId: this.colmena.id },
                bubbles: true,
                composed: true,
            })
        );
    }

    private getApiarioNombre(): string {
        const apiario = this.apiarios.find((a) => a.id === this.colmena.apiarioId);
        return apiario ? apiario.nombre : "Apiario no encontrado";
    }

    override render() {
        if (!this.colmena) return nothing;

        const c = this.colmena;
        const inactiva = !c.esActivo();

        return html`
            <wa-card
                    class="zi-card-compact ${inactiva ? "zi-item--inactivo" : ""}"
                    id="card-colmena-${c.id}"
                    data-testid="card-colmena"
            >
                <div class="wa-cluster wa-flex-nowrap wa-gap-m">
                    <wa-avatar shape="rounded" class="wa-brand zi-avatar-tone zi-item__thumb" label="Colmena">
                        <wa-icon slot="icon" name="cube"></wa-icon>
                    </wa-avatar>

                    <div class="wa-stack wa-gap-3xs zi-flex-1">
                        <div class="wa-cluster wa-gap-xs">
                            <strong>${c.numeroColmena}</strong>
                            <wa-badge
                                    variant=${inactiva ? "danger" : "success"}
                                    appearance="accent"
                                    size="small"
                            >${inactiva ? "Inactiva" : "Activa"}</wa-badge>
                        </div>
                        <div class="wa-cluster wa-flex-nowrap wa-gap-2xs wa-caption-s">
                            <wa-icon name="location-dot"></wa-icon>
                            <span class="wa-text-truncate">${this.getApiarioNombre()}</span>
                        </div>
                        <div class="wa-cluster wa-flex-nowrap wa-gap-2xs wa-caption-s">
                            <wa-icon name="calendar-check"></wa-icon>
                            <span class="wa-text-truncate">
                                Alta: ${c.fechaAlta
                                    ? html`<wa-format-date date=${toLocalIsoDateTime(c.fechaAlta)} lang="es-AR" year="numeric" month="short" day="numeric"></wa-format-date>`
                                    : "Sin fecha"}
                            </span>
                        </div>
                        ${c.notas
                                ? html`
                                    <div class="wa-cluster wa-flex-nowrap wa-gap-2xs wa-caption-s">
                                        <wa-icon name="note-sticky"></wa-icon>
                                        <span class="wa-text-truncate">${c.notas}</span>
                                    </div>`
                                : nothing}
                    </div>

                    <div class="wa-stack wa-align-items-end wa-gap-2xs">
                        <document-sync-status .documento=${this.colmena}></document-sync-status>
                        <wa-qr-code
                                data-testid="colmena-qr-code"
                                value=${c.id}
                                label=${`Código QR de la colmena ${c.numeroColmena}`}
                                size="72"
                                error-correction="M"
                        ></wa-qr-code>
                    </div>
                </div>
                <wa-details
                        appearance="plain"
                        class="zi-colmena-historial"
                        @wa-show=${() => { this.historialAbierto = true; }}
                >
                    <span slot="summary" class="wa-cluster wa-gap-xs wa-align-items-center">
                        <wa-icon name="clock-rotate-left"></wa-icon>
                        <span>Ver historial</span>
                    </span>
                    ${this.historialAbierto
                            ? html`
                                <traslado-timeline
                                        .colmenaId=${c.id}
                                        .apiarios=${this.apiarios}
                                ></traslado-timeline>`
                            : nothing}
                </wa-details>

                <div slot="footer" class="wa-cluster wa-gap-xs">
                    <wa-button
                            data-testid="colmena-trasladar-btn"
                            variant="brand"
                            appearance="accent"
                            size="small"
                            @click=${this.handleTrasladar}
                    >
                        <wa-icon slot="start" name="truck"></wa-icon>
                        Trasladar
                    </wa-button>
                    <wa-button
                            variant="neutral"
                            appearance="outlined"
                            size="small"
                            ?loading=${this.deleting}
                            @click=${this.handleDelete}
                    >
                        ${inactiva ? "Activar" : "Inactivar"}
                    </wa-button>
                </div>
            </wa-card>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "colmena-card": ColmenaCard;
    }
}