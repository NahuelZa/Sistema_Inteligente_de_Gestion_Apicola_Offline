import { html, nothing, type ReactiveController, type ReactiveControllerHost } from "lit";
import {
  GOOGLE_MAPS_MAP_ID,
  loadGoogleMaps,
  onGoogleMapsAuthFailure,
  type MapsLoadStatus,
} from "../config/google-maps";
import { Ubicacion } from "../models";

type MapsErrorStatus = Extract<MapsLoadStatus, "offline" | "missing-key" | "auth-error" | "error">;

export interface GoogleMapsRenderOptions {
  value?: Ubicacion;
  readonly?: boolean;
  markerTitle: string;
}

const DEFAULT_CENTER = new Ubicacion(-31.4201, -64.1888);

const toGmpPosition = (u: Ubicacion): string => `${u.lat},${u.lng}`;

const FALLBACK_SUFFIX = "Podés usar tu ubicación actual o ingresar las coordenadas manualmente.";

const FALLBACK_MESSAGES: Record<MapsErrorStatus, string> = {
  offline: "Sin conexión: el mapa interactivo no está disponible.",
  "missing-key": "Mapa interactivo no configurado (falta la clave de Google Maps).",
  "auth-error": "Google Maps rechazó la clave API (revisá la configuración en Google Cloud Console).",
  error: "No se pudo cargar el mapa interactivo.",
};

/**
 * Controlador reactivo de Lit que gestiona la carga, renderizado e interacción
 * de Google Maps (`<gmp-map>` y `<gmp-advanced-marker>`).
 */
export class GoogleMapsController implements ReactiveController {
  private status: MapsLoadStatus = "loading";
  private interactive = false;
  private mapEl?: google.maps.MapElement;
  private mapClickListener?: google.maps.MapsEventListener;
  private innerMapCheckFrame?: number;
  private unsubscribeAuthFailure?: () => void;

  constructor(
    private readonly host: ReactiveControllerHost & HTMLElement,
    private readonly onLocationSelected: (pos: Ubicacion) => void,
  ) {
    host.addController(this);
  }

  hostConnected(): void {
    this.unsubscribeAuthFailure = onGoogleMapsAuthFailure(() => {
      this.status = "auth-error";
      this.host.requestUpdate();
    });
    window.addEventListener("online", this.handleOnline);
    void this.loadMaps();
  }

  hostUpdated(): void {
    const mapEl = this.host.querySelector("gmp-map");
    if (!this.interactive || this.status !== "ready" || !mapEl) {
      this.detachMapListener();
      return;
    }

    if (mapEl === this.mapEl) return;

    this.detachMapListener();
    this.mapEl = mapEl;
    this.attachMapClickListener(mapEl);
  }

  hostDisconnected(): void {
    window.removeEventListener("online", this.handleOnline);
    this.unsubscribeAuthFailure?.();
    this.unsubscribeAuthFailure = undefined;
    this.detachMapListener();
  }

  public centerOn(pos: Ubicacion): void {
    const innerMap = this.mapEl?.innerMap;
    if (!innerMap) return;

    innerMap.panTo(pos.toLiteral());
    const zoom = innerMap.getZoom();
    if (zoom === undefined || zoom < 13) {
      innerMap.setZoom(14);
    }
  }

  public render({ value, readonly = false, markerTitle }: GoogleMapsRenderOptions) {
    this.interactive = !readonly;

    if (this.status === "loading") {
      return html`<wa-skeleton effect="pulse" class="zi-mapa-picker__skeleton"></wa-skeleton>`;
    }

    if (this.status === "ready") {
      let center = DEFAULT_CENTER;
      let zoom = 6;
      if (readonly && value) {
        center = value;
        zoom = 14;
      }

      let hint: unknown = nothing;
      if (!readonly) {
        hint = html`
          <span class="wa-caption-s wa-color-text-quiet">
            Tocá el mapa o arrastrá el marcador para ubicar el apiario.
          </span>
        `;
      }

      return html`
        <gmp-map
          class="zi-mapa-picker__map"
          center=${toGmpPosition(center)}
          zoom=${String(zoom)}
          map-id=${GOOGLE_MAPS_MAP_ID}
        >
          ${this.renderMarker(value, readonly, markerTitle)}
        </gmp-map>
        ${hint}
      `;
    }

    let message = `${FALLBACK_MESSAGES[this.status]} ${FALLBACK_SUFFIX}`;
    if (readonly && value) {
      message = `Coordenadas guardadas: ${value.format()}`;
    }

    return html`
      <wa-callout variant="neutral" size="small" data-testid="apiario-mapa-fallback">
        <wa-icon slot="icon" name="map-location-dot"></wa-icon>
        ${message}
      </wa-callout>
    `;
  }

  private renderMarker(value: Ubicacion | undefined, readonly: boolean, markerTitle: string) {
    if (!value) return nothing;
    return html`
      <gmp-advanced-marker
        position=${toGmpPosition(value)}
        title=${markerTitle}
        .gmpDraggable=${!readonly}
        ?gmp-draggable=${!readonly}
        @gmp-dragend=${this.handleMarkerDragEnd}
      ></gmp-advanced-marker>
    `;
  }

  private selectPosition(raw: Parameters<typeof Ubicacion.from>[0]): void {
    const pos = Ubicacion.from(raw);
    if (pos) {
      this.onLocationSelected(pos);
    }
  }

  private handleMarkerDragEnd = (event: Event): void => {
    const marker = event.currentTarget as google.maps.marker.AdvancedMarkerElement;
    this.selectPosition(marker.position);
  };

  private handleOnline = (): void => {
    if (this.status === "offline" || this.status === "error") {
      void this.loadMaps();
    }
  };

  private async loadMaps(): Promise<void> {
    this.status = "loading";
    this.host.requestUpdate();

    const status = await loadGoogleMaps();
    if (!this.host.isConnected) return;

    this.status = status;
    this.host.requestUpdate();
  }

  private attachMapClickListener(mapEl: google.maps.MapElement, attempts = 0): void {
    const innerMap = mapEl.innerMap;
    if (!innerMap) {
      if (attempts < 30 && this.host.isConnected && mapEl === this.mapEl) {
        this.innerMapCheckFrame = requestAnimationFrame(() => {
          this.innerMapCheckFrame = undefined;
          this.attachMapClickListener(mapEl, attempts + 1);
        });
      }
      return;
    }

    this.mapClickListener = innerMap.addListener("click", (event) => {
      this.selectPosition(event.latLng);
    });
  }

  private detachMapListener(): void {
    if (this.innerMapCheckFrame !== undefined) {
      cancelAnimationFrame(this.innerMapCheckFrame);
      this.innerMapCheckFrame = undefined;
    }
    this.mapClickListener?.remove();
    this.mapClickListener = undefined;
    this.mapEl = undefined;
  }
}
