import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import { SECCIONES_PROXIMAMENTE } from "../../constants";
import { dispatchNavigate } from "../../utils";

/**
 * Menú "Más": lista de funciones que todavía no tienen backend.
 * Se arma a partir de SECCIONES_PROXIMAMENTE.
 */
@customElement("mas-view")
export class MasView extends LitElement {
    override createRenderRoot() {
        return this;
    }

    private ir(ruta: string): void {
        dispatchNavigate(this, ruta);
    }

    override render() {
        return html`
      <section class="wa-stack wa-gap-m" data-testid="mas-view">
        <p class="wa-body-m wa-color-text-quiet">
          Estas funciones están en desarrollo y se irán sumando a Ziumeñ.
        </p>
        <ul class="wa-list-plain wa-stack wa-gap-s">
          ${SECCIONES_PROXIMAMENTE.map(
            (s) => html`
              <li>
                <button
                  type="button"
                  class="wa-cluster wa-flex-nowrap wa-gap-m wa-border-radius-l zi-mas__item"
                  data-testid="mas-${s.id}"
                  @click=${() => this.ir(s.ruta)}
                >
                  <wa-avatar shape="rounded" class="wa-brand zi-avatar-tone zi-mas__icono" label=${s.titulo}>
                    <wa-icon slot="icon" name=${s.icono}></wa-icon>
                  </wa-avatar>
                  <span class="wa-stack wa-gap-3xs zi-flex-1">
                    <strong>${s.titulo}</strong>
                    <small class="wa-caption-s">${s.descripcion}</small>
                  </span>
                  <wa-badge variant="warning" appearance="outlined" size="small">Próximamente</wa-badge>
                  <wa-icon class="wa-color-text-quiet zi-mas__flecha" name="chevron-right"></wa-icon>
                </button>
              </li>
            `
        )}
        </ul>
      </section>
    `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "mas-view": MasView;
    }
}