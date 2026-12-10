import {LitElement, html, nothing} from "lit";
import {customElement, property} from "lit/decorators.js";
import type {DocumentWithId} from "../../../services";
import type {Inspeccion, Colmena, Apiario} from "../../../models";
import {toLocalIsoDateTime} from "../../../utils";

/**
 * Componente para mostrar una tarjeta individual de Inspección de Colmena.
 */
@customElement("inspeccion-card")
export class InspeccionCard extends LitElement {
    @property({type: Object}) inspeccion!: DocumentWithId<Inspeccion>;
    @property({type: Array}) colmenas: DocumentWithId<Colmena>[] = [];
    @property({type: Array}) apiarios: DocumentWithId<Apiario>[] = [];
    @property({type: Boolean}) deleting = false;

    override createRenderRoot() {
        return this;
    }

    private handleAnular() {
        this.dispatchEvent(
            new CustomEvent("anular", {
                detail: {inspeccion: this.inspeccion},
                bubbles: true,
                composed: true,
            })
        );
    }

    private getColmenaLabel(): string {
        const colmena = this.colmenas?.find((c) => c.id === this.inspeccion?.colmenaId);
        return colmena ? `Colmena ${colmena.numeroColmena}` : "Sin Colmena";
    }

    private getSanidadBadgeVariant(estado?: string): "success" | "warning" | "danger" | "neutral" {
        switch (estado) {
            case "bueno":
                return "success";
            case "alerta":
                return "warning";
            case "enferma":
                return "danger";
            default:
                return "neutral";
        }
    }

    override render() {
        if (!this.inspeccion) return nothing;

        const colmenaLabel = this.getColmenaLabel();
        const notas = this.inspeccion.notas || "";
        const esAnulada = this.inspeccion.anulada === true;

        return html`
            <wa-card id="card-inspeccion-${this.inspeccion.id}">
                <div slot="header" class="wa-cluster wa-gap-xs wa-align-items-center">
                    <wa-icon name="clipboard-check" style="color: var(--wa-color-brand); font-size: 1.15rem;"></wa-icon>
                    <strong class="wa-heading-m">Inspección - ${colmenaLabel}</strong>
                    ${esAnulada ? html`
                        <wa-badge variant="danger" appearance="accent" size="small">Anulada</wa-badge>` : nothing}
                </div>
                <div slot="header-actions">
                    <document-sync-status .documento=${this.inspeccion}></document-sync-status>
                    <wa-badge
                            variant=${this.getSanidadBadgeVariant(this.inspeccion.estadoSanitario)}
                            appearance="accent"
                            size="small"
                    >
                        Sanidad: ${this.inspeccion.estadoSanitario || "N/A"}
                    </wa-badge>
                </div>

                <div class="wa-stack wa-gap-s">
                    <div class="wa-cluster wa-gap-xs wa-align-items-center wa-caption-s wa-color-text-quiet">
                        <wa-icon name="calendar" class="wa-color-text-quiet"></wa-icon>
                        <span>
              <strong>Fecha:</strong>
              ${this.inspeccion.fecha
                      ? html`<wa-format-date
                              date=${toLocalIsoDateTime(this.inspeccion.fecha)}
                              lang="es-AR"
                              year="numeric"
                              month="short"
                              day="numeric"
                      ></wa-format-date>`
                      : "Sin fecha"}
            </span>
                    </div>

                    <div class="wa-cluster wa-gap-xs" style="flex-wrap: wrap;">
                        <wa-badge variant="neutral" appearance="outlined" size="small">
                            <wa-icon slot="start" name="users"></wa-icon>
                            Población: ${this.inspeccion.poblacion || "media"}
                        </wa-badge>

                        <wa-badge
                                variant=${this.inspeccion.reinaVista ? "success" : "neutral"}
                                appearance="outlined"
                                size="small"
                        >
                            <wa-icon slot="start"
                                     name=${this.inspeccion.reinaVista ? "circle-check" : "circle-xmark"}></wa-icon>
                            ${this.inspeccion.reinaVista ? "Reina vista" : "Reina no vista"}
                        </wa-badge>

                        <wa-badge
                                variant=${this.inspeccion.tienePostura ? "success" : "neutral"}
                                appearance="outlined"
                                size="small"
                        >
                            <wa-icon slot="start"
                                     name=${this.inspeccion.tienePostura ? "circle-check" : "circle-xmark"}></wa-icon>
                            ${this.inspeccion.tienePostura ? "Tiene postura" : "Sin postura"}
                        </wa-badge>
                    </div>

                    ${this.inspeccion.enfermedadesDetectadas
                            ? html`
                                <div class="wa-cluster wa-gap-xs wa-align-items-center wa-body-s wa-color-danger">
                                    <wa-icon name="triangle-exclamation"></wa-icon>
                                    <span><strong>Enfermedades:</strong> ${this.inspeccion.enfermedadesDetectadas}</span>
                                </div>
                            `
                            : nothing}

                    ${esAnulada && this.inspeccion.motivoAnulacion
                            ? html`
                                <div class="wa-cluster wa-gap-xs wa-align-items-center wa-body-s wa-color-text-quiet">
                                    <wa-icon name="circle-xmark" class="wa-color-text-quiet"></wa-icon>
                                    <span><strong>Motivo anulación:</strong> ${this.inspeccion.motivoAnulacion}</span>
                                </div>
                            `
                            : nothing}

                    ${notas
                            ? html`
                                <div class="wa-cluster wa-gap-xs wa-align-items-start wa-body-s wa-color-text-normal">
                                    <wa-icon name="note-sticky" class="wa-color-text-quiet"
                                             style="margin-top: 3px;"></wa-icon>
                                    <span>${notas}</span>
                                </div>
                            `
                            : nothing}
                </div>
                ${!this.inspeccion.anulada ?
                        html`
                            <wa-button
                                    slot="footer"
                                    variant="danger"
                                    appearance="filled"
                                    size="small"
                                    ?loading=${this.deleting}
                                    @click=${this.handleAnular}
                            >
                                <wa-icon slot="start" name="circle-xmark"></wa-icon>
                                Anular
                            </wa-button>
                            `: nothing }
            </wa-card>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "inspeccion-card": InspeccionCard;
    }
}
