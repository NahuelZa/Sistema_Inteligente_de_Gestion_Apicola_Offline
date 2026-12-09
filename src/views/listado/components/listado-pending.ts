import {html, LitElement} from "lit";
import {customElement, property} from "lit/decorators.js";
import "@awesome.me/webawesome/dist/components/card/card.js";
import "@awesome.me/webawesome/dist/components/skeleton/skeleton.js";

/**
 * Componente que muestra un estado de carga (pending) con tarjetas skeleton y texto.
 *
 * @attribute loading-text - Texto mostrado mientras se cargan los datos.
 */
@customElement("listado-pending")
export class ListadoPending extends LitElement {

  @property({type: String}) loadingText = "Cargando...";

  override createRenderRoot() {
    return this;
  }

  private renderSkeletonCard() {
    return html`
      <wa-card class="zi-card-compact">
        <div class="wa-cluster wa-flex-nowrap wa-gap-m">
          <wa-skeleton effect="sheen" class="zi-skeleton-avatar"></wa-skeleton>
          <div class="wa-stack wa-gap-xs zi-flex-1">
            <wa-skeleton effect="sheen" class="zi-skeleton-line--medium"></wa-skeleton>
            <wa-skeleton effect="sheen" class="zi-skeleton-line--long"></wa-skeleton>
            <wa-skeleton effect="sheen" class="zi-skeleton-line--short"></wa-skeleton>
          </div>
        </div>
        <div slot="footer" class="wa-cluster wa-gap-xs">
          <wa-skeleton effect="sheen" class="zi-skeleton-btn"></wa-skeleton>
          <wa-skeleton effect="sheen" class="zi-skeleton-btn"></wa-skeleton>
        </div>
      </wa-card>
    `;
  }

  override render() {
    return html`
      <div role="status" aria-label=${this.loadingText} class="wa-stack wa-gap-m">
        <div class="wa-grid wa-align-items-start zi-grid">
          ${this.renderSkeletonCard()}
          ${this.renderSkeletonCard()}
          ${this.renderSkeletonCard()}
        </div>
        <span class="wa-body-s wa-color-text-quiet wa-text-center">${this.loadingText}</span>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "listado-pending": ListadoPending;
  }
}
