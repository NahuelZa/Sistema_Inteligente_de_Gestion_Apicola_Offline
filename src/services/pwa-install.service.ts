export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

/**
 * Servicio singleton que captura `beforeinstallprompt` y detecta iOS / modo standalone.
 */
export class PwaInstallService {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private listeners = new Set<() => void>();
  private initialized = false;
  private installed: boolean;

  constructor() {
    this.installed = this.checkStandalone();
  }

  private checkStandalone(): boolean {
    const isMediaStandalone =
      typeof window !== "undefined" &&
      window.matchMedia?.("(display-mode: standalone)")?.matches;
    const isNavigatorStandalone =
      typeof navigator !== "undefined" &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return isMediaStandalone || isNavigatorStandalone;
  }

  public init(): void {
    if (this.initialized || typeof window === "undefined") return;
    this.initialized = true;
    this.installed = this.checkStandalone();

    window.addEventListener("beforeinstallprompt", this.onBeforeInstallPrompt);
    window.addEventListener("appinstalled", this.onAppInstalled);
    window.matchMedia?.("(display-mode: standalone)")?.addEventListener?.("change", this.onDisplayModeChange);
  }

  private onBeforeInstallPrompt = (event: Event): void => {
    event.preventDefault();
    this.deferredPrompt = event as BeforeInstallPromptEvent;
    this.installed = false;
    this.notify();
  };

  private onAppInstalled = (): void => {
    this.deferredPrompt = null;
    this.installed = true;
    this.notify();
  };

  private onDisplayModeChange = (event: MediaQueryListEvent): void => {
    if (!event.matches) return;
    this.deferredPrompt = null;
    this.installed = true;
    this.notify();
  };

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }

  get canInstallNative(): boolean {
    return this.deferredPrompt !== null && !this.installed;
  }

  get isInstalled(): boolean {
    return this.installed;
  }

  get isIos(): boolean {
    if (typeof navigator === "undefined") return false;
    if (typeof window !== "undefined" && "MSStream" in window) return false;
    return (
      /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  }

  get canShow(): boolean {
    return !this.installed && (this.canInstallNative || this.isIos);
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
    if (!this.deferredPrompt) {
      return "unavailable";
    }

    const promptEvent = this.deferredPrompt;
    this.deferredPrompt = null;
    this.notify();

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === "accepted") {
        this.installed = true;
        this.notify();
      }
      return outcome;
    } catch (error) {
      console.error("Error al mostrar el diálogo de instalación PWA:", error);
      return "dismissed";
    }
  }
}

export const pwaInstallService = new PwaInstallService();
pwaInstallService.init();
