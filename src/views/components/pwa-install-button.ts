import { LitElement, html, nothing } from "lit";
import { customElement, state } from "lit/decorators.js";
import { PwaInstallController } from "../../controllers";
import { dispatchToast } from "../../utils";

/**
 * Botón de instalación de la PWA para la barra superior.
 * Delega el estado y el prompt en `PwaInstallController`.
 */
@customElement("pwa-install-button")
export class PwaInstallButton extends LitElement {
  private pwa = new PwaInstallController(this);
  @state() private showIosDialog = false;

  override createRenderRoot() {
    return this;
  }

  override willUpdate(): void {
    this.hidden = !this.pwa.canShow;
  }

  private async handleInstallClick(): Promise<void> {
    if (this.pwa.canInstallNative) {
      const outcome = await this.pwa.install();
      if (outcome === "accepted") {
        dispatchToast(this, "¡Ziumeñ se está instalando en tu dispositivo!", {
          variant: "success",
          icon: "circle-check",
        });
      }
      return;
    }

    if (this.pwa.isIos) {
      this.showIosDialog = true;
    }
  }

  private handleIosDialogHide(event: Event): void {
    if (event.target !== event.currentTarget) return;
    this.showIosDialog = false;
  }

  override render() {
    if (!this.pwa.canShow) {
      return nothing;
    }

    return html`
      <wa-button
        id="btn-install-pwa"
        data-testid="pwa-install-btn"
        type="button"
        variant="brand"
        appearance="accent"
        size="xs"
        ?loading=${this.pwa.isPrompting}
        @click=${this.handleInstallClick}
      >
        <wa-icon slot="start" name="download"></wa-icon>
        Instalar app
      </wa-button>
      <wa-tooltip for="btn-install-pwa">
        Instalar Ziumeñ en este dispositivo
      </wa-tooltip>

      ${this.pwa.isIos
        ? html`
            <wa-dialog
              data-testid="pwa-ios-dialog"
              label="Instalar Ziumeñ"
              light-dismiss
              .open=${this.showIosDialog}
              @wa-hide=${this.handleIosDialogHide}
            >
              <div class="zi-pwa-ios-steps">
                <p>Para instalar Ziumeñ en tu iPhone o iPad:</p>
                <ol>
                  <li>
                    Tocá el botón <strong>Compartir</strong>
                    <wa-icon name="arrow-up-from-bracket" label="Compartir"></wa-icon>
                    en la barra del navegador.
                  </li>
                  <li>Elegí <strong>Agregar a inicio</strong>.</li>
                  <li>Tocá <strong>Agregar</strong> para confirmar.</li>
                </ol>
              </div>
              <wa-button
                slot="footer"
                type="button"
                variant="brand"
                appearance="accent"
                data-dialog="close"
                data-testid="pwa-ios-dialog-close"
              >
                Entendido
              </wa-button>
            </wa-dialog>
          `
        : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "pwa-install-button": PwaInstallButton;
  }
}
