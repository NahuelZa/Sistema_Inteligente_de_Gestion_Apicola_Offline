import type { ReactiveController, ReactiveControllerHost } from "lit";
import { pwaInstallService, type PwaInstallService } from "../services/pwa-install.service";

/**
 * Controlador reactivo de Lit que conecta un componente con `PwaInstallService`.
 */
export class PwaInstallController implements ReactiveController {
  private host: ReactiveControllerHost;
  private service: PwaInstallService;
  private unsubscribe?: () => void;

  public isPrompting = false;

  constructor(host: ReactiveControllerHost, service: PwaInstallService = pwaInstallService) {
    this.host = host;
    this.service = service;
    host.addController(this);
  }

  get canShow(): boolean {
    return this.service.canShow;
  }

  get canInstallNative(): boolean {
    return this.service.canInstallNative;
  }

  get isIos(): boolean {
    return this.service.isIos;
  }

  hostConnected(): void {
    this.unsubscribe = this.service.subscribe(() => this.host.requestUpdate());
  }

  hostDisconnected(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
  }

  public async install(): Promise<"accepted" | "dismissed" | "unavailable"> {
    if (this.isPrompting) return "unavailable";
    this.isPrompting = true;
    this.host.requestUpdate();

    try {
      return await this.service.promptInstall();
    } finally {
      this.isPrompting = false;
      this.host.requestUpdate();
    }
  }
}
