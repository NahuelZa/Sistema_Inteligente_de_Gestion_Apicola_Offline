import { html, nothing, type ReactiveController, type ReactiveControllerHost } from "lit";
import { dispatchToast } from "../utils";

export type FeedbackVariant = "success" | "warning" | "danger";
export type FeedbackMode = "callout" | "toast";

export interface FeedbackState {
  message: string;
  variant: FeedbackVariant;
}

export interface FeedbackControllerOptions {
  mode?: FeedbackMode;
}

export class FeedbackController implements ReactiveController {
  private host: ReactiveControllerHost;
  private timer?: number;
  private readonly mode: FeedbackMode;
  public state: FeedbackState | null = null;

  constructor(host: ReactiveControllerHost, options: FeedbackControllerOptions = {}) {
    this.host = host;
    this.mode = options.mode ?? "callout";
    host.addController(this);
  }

  hostDisconnected(): void {
    window.clearTimeout(this.timer);
  }

  private getIcon(variant: FeedbackVariant): string {
    if (variant === "success") {
      return "circle-check";
    } else if (variant === "warning") {
      return "triangle-exclamation";
    } else {
      return "circle-xmark";
    }
  }

  show(message: string, variant: FeedbackVariant = "success", durationMs = 4000): void {
    if (this.mode === "toast") {
      dispatchToast(this.host instanceof EventTarget ? this.host : window, message, {
        variant,
        icon: this.getIcon(variant),
        duration: durationMs,
      });
      return;
    }

    this.state = { message, variant };
    this.host.requestUpdate();

    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.state = null;
      this.host.requestUpdate();
    }, durationMs);
  }

  clear(): void {
    window.clearTimeout(this.timer);
    this.state = null;
    this.host.requestUpdate();
  }

  render() {
    if (this.mode === "toast" || !this.state) {
      return nothing;
    }

    const icon = this.getIcon(this.state.variant);

    return html`
      <wa-callout variant=${this.state.variant} size="small">
        <wa-icon slot="icon" name=${icon}></wa-icon>
        ${this.state.message}
      </wa-callout>
    `;
  }
}
