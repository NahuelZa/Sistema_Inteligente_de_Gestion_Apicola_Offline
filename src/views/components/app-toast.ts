import { LitElement, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import type WaToast from "@awesome.me/webawesome/dist/components/toast/toast.js";
import type { ToastCreateOptions } from "@awesome.me/webawesome/dist/components/toast/toast.js";
import { TOAST_EVENT, type ToastDetail } from "../../utils";

/**
 * Contenedor único de notificaciones efímeras basado en `<wa-toast>`.
 * Escucha eventos `app-toast` despachados desde cualquier componente.
 */
@customElement("app-toast")
export class AppToast extends LitElement {
  @property({ type: String }) placement: WaToast["placement"] = "bottom-end";

  override createRenderRoot() {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener(TOAST_EVENT, this.handleToastEvent as EventListener);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener(TOAST_EVENT, this.handleToastEvent as EventListener);
  }

  private handleToastEvent = (event: CustomEvent<ToastDetail>): void => {
    if (event.detail?.message) {
      this.show(event.detail.message, event.detail.options);
    }
  };

  public show(message: string, options: ToastCreateOptions = {}): void {
    const waToast = this.querySelector<WaToast>("wa-toast");
    if (!waToast) return;

    void customElements.whenDefined("wa-toast").then(() => {
      void waToast.create(message, { duration: 4000, ...options });
    });
  }

  override render() {
    return html`<wa-toast placement=${this.placement}></wa-toast>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "app-toast": AppToast;
  }
}
