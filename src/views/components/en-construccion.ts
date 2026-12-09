import { LitElement, html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { ROUTES } from "../../constants";
import { dispatchNavigate } from "../../utils";

/**
 * Cartel "En construcción" para funcionalidades que todavía no tienen backend.
 *
 * Uso como página completa:
 *   <en-construccion titulo="Tareas" descripcion="..." icono="list-check"></en-construccion>
 *
 * Uso como franja dentro de otra pantalla:
 *   <en-construccion banner titulo="Escaneo de QR"></en-construccion>
 */
@customElement("en-construccion")
export class EnConstruccion extends LitElement {
    @property({ type: String }) titulo: string = "Esta sección";
    @property({ type: String }) descripcion: string =
        "Todavía no está disponible. Estamos trabajando en ella.";
    @property({ type: String }) icono: string = "screwdriver-wrench";
    @property({ type: Boolean }) banner: boolean = false;
    @property({ type: Boolean, attribute: "sin-volver" }) sinVolver: boolean = false;
    @property({ type: String, attribute: "ruta-volver" }) rutaVolver: string =
        ROUTES.LISTADO_APIARIOS;

    override createRenderRoot() {
        return this;
    }

    private volver(): void {
        dispatchNavigate(this, this.rutaVolver);
    }

    private renderBanner() {
        return html`
      <wa-callout
        variant="warning"
        size="s"
        class="zi-construccion-banner"
        data-testid="en-construccion-banner"
        role="status"
      >
        <wa-icon slot="icon" name=${this.icono}></wa-icon>
        <strong>En construcción</strong> · ${this.titulo}
      </wa-callout>
    `;
    }

    private renderPagina() {
        return html`
      <wa-card class="zi-construccion" data-testid="en-construccion">
        <div class="wa-stack wa-align-items-center wa-text-center wa-gap-s zi-construccion__body">
          <wa-avatar shape="circle" class="wa-warning zi-avatar-tone zi-construccion__icono" label=${this.titulo}>
            <wa-icon slot="icon" name=${this.icono}></wa-icon>
          </wa-avatar>
          <wa-badge variant="warning" appearance="accent">En construcción</wa-badge>
          <h2 class="wa-heading-l">${this.titulo}</h2>
          <p class="wa-body-m wa-color-text-quiet zi-measure-narrow">${this.descripcion}</p>
          ${this.sinVolver
            ? nothing
            : html`
                <wa-button
                  data-testid="en-construccion-volver"
                  variant="brand"
                  appearance="accent"
                  @click=${this.volver}
                >
                  <wa-icon slot="start" name="arrow-left"></wa-icon>
                  Volver
                </wa-button>
              `}
        </div>
      </wa-card>
    `;
    }

    override render() {
        return this.banner ? this.renderBanner() : this.renderPagina();
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "en-construccion": EnConstruccion;
    }
}