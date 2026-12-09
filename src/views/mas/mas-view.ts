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
      <section class="zi-mas" data-testid="mas-view">
        <p class="zi-mas__intro">
          Estas funciones están en desarrollo y se irán sumando a Ziumeñ.
        </p>
        <ul class="zi-mas__lista">
          ${SECCIONES_PROXIMAMENTE.map(
            (s) => html`
              <li>
                <button
                  type="button"
                  class="zi-mas__item"
                  data-testid="mas-${s.id}"
                  @click=${() => this.ir(s.ruta)}
                >
                  <wa-avatar shape="rounded" class="zi-mas__icono" label=${s.titulo}>
                    <wa-icon slot="icon" name=${s.icono}></wa-icon>
                  </wa-avatar>
                  <span class="zi-mas__info">
                    <strong>${s.titulo}</strong>
                    <small>${s.descripcion}</small>
                  </span>
                  <wa-badge variant="warning" appearance="outlined" size="small">Próximamente</wa-badge>
                  <wa-icon class="zi-mas__flecha" name="chevron-right"></wa-icon>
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