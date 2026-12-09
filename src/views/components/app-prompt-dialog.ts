import { LitElement, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type WaTextarea from "@awesome.me/webawesome/dist/components/textarea/textarea.js";

export type PromptDialogVariant = "neutral" | "brand" | "success" | "warning" | "danger";

let nextPromptId = 0;

/**
 * Diálogo modal declarativo con campo de texto basado en `<wa-dialog>`.
 */
@customElement("app-prompt-dialog")
export class AppPromptDialog extends LitElement {
  @property({ type: Boolean }) open = false;
  @property({ type: String }) label = "";
  @property({ type: String, attribute: "field-label" }) fieldLabel = "";
  @property({ type: String }) placeholder = "";
  @property({ type: String, attribute: "confirm-label" }) confirmLabel = "Confirmar";
  @property({ type: String, attribute: "cancel-label" }) cancelLabel = "Cancelar";
  @property({ type: String, attribute: "confirm-variant" }) confirmVariant: PromptDialogVariant = "danger";
  @property({ type: Boolean }) required = true;

  @state() private value = "";

  private readonly formId = `app-prompt-form-${++nextPromptId}`;
  private confirming = false;

  override createRenderRoot() {
    return this;
  }

  override updated(changed: PropertyValues): void {
    if (changed.has("open") && this.open) {
      this.value = "";
      this.confirming = false;
      const textarea = this.querySelector<WaTextarea>("wa-textarea");
      if (textarea) {
        textarea.value = "";
      }
    }
  }

  private handleInput(event: Event): void {
    const target = event.target as WaTextarea;
    this.value = target.value ?? "";
  }

  private handleSubmit(event: Event): void {
    event.preventDefault();
    const textarea = this.querySelector<WaTextarea>("wa-textarea");
    const trimmed = (textarea?.value ?? this.value).trim();

    if (this.required && !trimmed) {
      textarea?.reportValidity();
      textarea?.focus();
      return;
    }

    this.confirming = true;
    this.dispatchEvent(
      new CustomEvent<{ value: string }>("confirm", {
        detail: { value: trimmed },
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
        data-testid="prompt-dialog"
        label=${this.label}
        light-dismiss
        .open=${this.open}
        @wa-hide=${this.handleHide}
      >
        <form id=${this.formId} @submit=${this.handleSubmit}>
          <wa-textarea
            data-testid="dialog-prompt-input"
            label=${this.fieldLabel}
            placeholder=${this.placeholder}
            rows="3"
            ?required=${this.required}
            autofocus
            .value=${this.value}
            @input=${this.handleInput}
          ></wa-textarea>
        </form>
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
          type="submit"
          form=${this.formId}
          variant=${this.confirmVariant}
          appearance="accent"
          data-testid="dialog-confirm-btn"
          @click=${this.handleSubmit}
        >
          ${this.confirmLabel}
        </wa-button>
      </wa-dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "app-prompt-dialog": AppPromptDialog;
  }
}
