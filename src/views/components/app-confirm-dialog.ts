import { LitElement, html, type PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";

export type ConfirmDialogVariant = "neutral" | "brand" | "success" | "warning" | "danger";

/**
 * Diálogo modal declarativo de confirmación basado en `<wa-dialog>`.
 */
@customElement("app-confirm-dialog")
export class AppConfirmDialog extends LitElement {
  @property({ type: Boolean }) open = false;
  @property({ type: String }) label = "";
  @property({ type: String }) message = "";
  @property({ type: String, attribute: "confirm-label" }) confirmLabel = "Confirmar";
  @property({ type: String, attribute: "cancel-label" }) cancelLabel = "Cancelar";
  @property({ type: String, attribute: "confirm-variant" }) confirmVariant: ConfirmDialogVariant = "brand";

  private confirming = false;

  override createRenderRoot() {
    return this;
  }

  override updated(changed: PropertyValues): void {
    if (changed.has("open") && this.open) {
      this.confirming = false;
    }
  }

  private handleConfirm(): void {
    this.confirming = true;
    this.dispatchEvent(
      new CustomEvent("confirm", {
        bubbles: true,
        composed: true,
      })
    );
  }

  private handleHide(event: Event): void {
    if (event.target !== event.currentTarget) return;
    if (this.confirming) {
      this.confirming = false;
      return;
    }
    this.dispatchEvent(
      new CustomEvent("cancel", {
        bubbles: true,
        composed: true,
      })
    );
  }

  override render() {
    return html`
      <wa-dialog
        data-testid="confirm-dialog"
        label=${this.label}
        light-dismiss
        .open=${this.open}
        @wa-hide=${this.handleHide}
      >
        <p style="margin: 0;">${this.message}</p>
        <wa-button
          slot="footer"
          type="button"
          variant="neutral"
          appearance="outlined"
          data-dialog="close"
          data-testid="dialog-cancel-btn"
        >
          ${this.cancelLabel}
        </wa-button>
        <wa-button
          slot="footer"
          type="button"
          variant=${this.confirmVariant}
          appearance="accent"
          data-testid="dialog-confirm-btn"
          @click=${this.handleConfirm}
        >
          ${this.confirmLabel}
        </wa-button>
      </wa-dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "app-confirm-dialog": AppConfirmDialog;
  }
}
