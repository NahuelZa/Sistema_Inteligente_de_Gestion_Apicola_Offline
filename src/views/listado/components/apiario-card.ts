import {LitElement, html, nothing} from "lit";
import {customElement, property} from "lit/decorators.js";
import type {ApiarioModel} from "../../../models/apiario.model";
import type {ModeloBase} from "../../../models";

/**
 * Fila de apiario para el listado "Mis apiarios".
 * Recibe los datos por propiedades y avisa lo que hace el usuario por eventos.
 */
@customElement("apiario-card")
export class ApiarioCard extends LitElement {
    @property({type: Object}) apiario!: ModeloBase;
    @property({type: Number, attribute: "colmenas-count"}) colmenasCount = 0;
    @property({type: Boolean}) deleting = false;

    override createRenderRoot() {
        return this;
    }

    private handleDelete() {
        this.dispatchEvent(
            new CustomEvent("delete", {
                detail: {apiario: this.apiario},
                bubbles: true,
                composed: true,
            })
        );
    }

    private handleVerColmenas() {
        this.dispatchEvent(
            new CustomEvent("ver-colmenas", {
                detail: {apiario: this.apiario},
                bubbles: true,
                composed: true,
            })
        );
    }

    override render() {
        if (!this.apiario) return nothing;

        const a = this.apiario as ApiarioModel;
        const inactivo = !a.esActivo();
        const n = this.colmenasCount;

        return html`
            <wa-card
                    class="zi-card-compact ${inactivo ? "zi-item--inactivo" : ""}"
                    id="card-apiario-${a.id}"
                    data-testid="card-apiario"
            >
                <div class="wa-cluster wa-flex-nowrap wa-gap-m">
                    <wa-avatar shape="rounded" class="wa-brand zi-avatar-tone zi-item__thumb" label="Apiario">
                        <wa-icon slot="icon" name="cubes-stacked"></wa-icon>
                    </wa-avatar>

                    <div class="wa-stack wa-gap-3xs zi-flex-1">
                        <div class="wa-cluster wa-gap-xs">
                            <strong>${a.nombre}</strong>
                            ${inactivo
                                    ? html`<wa-badge variant="danger" appearance="accent" size="small">Inactivo</wa-badge>`
                                    : nothing}
                        </div>
                        <div class="wa-cluster wa-flex-nowrap wa-gap-2xs wa-caption-s">
                            <wa-icon name="location-dot"></wa-icon>
                            <span class="wa-text-truncate">${a.ubicacion || "Sin ubicación"}</span>
                        </div>
                        <div class="wa-cluster wa-flex-nowrap wa-gap-2xs wa-caption-s">
                            <wa-icon name="cube"></wa-icon>
                            <span class="wa-text-truncate">${n} ${n === 1 ? "colmena" : "colmenas"}</span>
                        </div>
                        ${a.notas
                                ? html`
                                <div class="wa-cluster wa-flex-nowrap wa-gap-2xs wa-caption-s">
                                    <wa-icon name="note-sticky"></wa-icon>
                                    <span class="wa-text-truncate">${a.notas}</span>
                                </div>`
                                : nothing}
                    </div>

                    <div class="wa-stack wa-align-items-end wa-gap-2xs">
                        <document-sync-status .documento=${this.apiario}></document-sync-status>
                    </div>
                </div>

                <div slot="footer" class="wa-cluster wa-gap-xs">
                    <wa-button
                            data-testid="apiario-ver-colmenas-btn"
                            size="small"
                            variant="brand"
                            appearance="accent"
                            @click=${this.handleVerColmenas}
                    >
                        <wa-icon slot="start" name="cube"></wa-icon>
                        Ver colmenas
                    </wa-button>
                    <wa-button
                            size="small"
                            variant="neutral"
                            appearance="outlined"
                            ?loading=${this.deleting}
                            @click=${this.handleDelete}
                    >
                        ${inactivo ? "Activar" : "Inactivar"}
                    </wa-button>
                </div>
            </wa-card>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "apiario-card": ApiarioCard;
    }
}