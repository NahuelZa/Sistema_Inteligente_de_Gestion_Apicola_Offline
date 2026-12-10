import { LitElement, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { GoogleMapsController } from "../../controllers";
import { Ubicacion } from "../../models";

type CoordField = "lat" | "lng";

interface PickerError {
  field: CoordField | "both" | "none";
  message: string;
}

const ERROR_ID = "apiario-ubicacion-error";

const GEO_ERROR_MESSAGES: Record<number, string> = {
  1: "Permiso de ubicación denegado. Podés marcar el punto en el mapa o ingresar las coordenadas.",
  3: "Se agotó el tiempo para obtener la ubicación GPS.",
};

/**
 * Selector y visor de ubicación geográfica basado en Google Maps Web Components
 * (`<gmp-map>` y `<gmp-advanced-marker>`), con soporte offline mediante GPS y carga manual.
 */
@customElement("ubicacion-mapa-picker")
export class UbicacionMapaPicker extends LitElement {
  @property({ type: Object }) value?: Ubicacion;
  @property({ type: Boolean, reflect: true }) readonly = false;
  @property({ type: String, attribute: "marker-title" }) markerTitle = "Ubicación del apiario";

  @state() private latText = "";
  @state() private lngText = "";
  @state() private error?: PickerError;
  @state() private locating = false;

  private maps = new GoogleMapsController(this, (pos) => this.applyNewPosition(pos, false));

  override createRenderRoot() {
    return this;
  }

  /**
   * Limpia la ubicación seleccionada y el estado de validación.
   */
  public reset(): void {
    this.value = undefined;
    this.latText = "";
    this.lngText = "";
    this.error = undefined;
  }

  /**
   * Valida la selección o las coordenadas ingresadas manualmente.
   * Muestra el mensaje de error y enfoca el campo inválido si corresponde.
   */
  public validate(): boolean {
    this.error = this.computeValidationError();

    if (this.error) {
      let targetId = "#apiario-lat";
      if (this.error.field === "lng") {
        targetId = "#apiario-lng";
      }
      this.querySelector<HTMLElement>(targetId)?.focus();
      return false;
    }

    return true;
  }

  private applyNewPosition(pos: Ubicacion, shouldCenterMap: boolean): void {
    this.value = pos;
    this.latText = String(pos.lat);
    this.lngText = String(pos.lng);
    this.error = undefined;

    if (shouldCenterMap) {
      this.maps.centerOn(pos);
    }
  }

  private computeValidationError(): PickerError | undefined {
    const latTrim = this.latText.trim();
    const lngTrim = this.lngText.trim();

    if (!latTrim && !lngTrim) {
      return {
        field: "both",
        message: "Seleccioná la ubicación del apiario en el mapa o ingresá las coordenadas.",
      };
    }

    if (!latTrim || !Ubicacion.esLatitudValida(Number(latTrim))) {
      return { field: "lat", message: "Ingresá una latitud válida entre -90 y 90." };
    }

    if (!lngTrim || !Ubicacion.esLongitudValida(Number(lngTrim))) {
      return { field: "lng", message: "Ingresá una longitud válida entre -180 y 180." };
    }

    return undefined;
  }

  private handleCoordinateInput(field: CoordField, rawValue: string): void {
    if (field === "lat") {
      this.latText = rawValue;
    } else {
      this.lngText = rawValue;
    }

    const latTrim = this.latText.trim();
    const lngTrim = this.lngText.trim();
    let parsed: Ubicacion | undefined;
    if (latTrim && lngTrim) {
      parsed = Ubicacion.tryCreate(Number(latTrim), Number(lngTrim));
    }

    this.value = parsed;

    if (parsed) {
      this.error = undefined;
      this.maps.centerOn(parsed);
    }
  }

  private handleCoordinateBlur(): void {
    const hasValidationError = this.error !== undefined && this.error.field !== "none";
    if (!this.latText.trim() && !this.lngText.trim() && !hasValidationError) {
      return;
    }
    this.error = this.computeValidationError();
  }

  private handleUsarUbicacionActual(): void {
    if (!navigator.geolocation) {
      this.error = { field: "none", message: "Tu navegador no soporta geolocalización." };
      return;
    }

    this.locating = true;
    this.error = undefined;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!this.isConnected) return;
        this.locating = false;
        const pos = Ubicacion.tryCreate(position.coords.latitude, position.coords.longitude);
        if (!pos) {
          this.error = {
            field: "none",
            message: "No se pudieron obtener coordenadas válidas del dispositivo.",
          };
          return;
        }
        this.applyNewPosition(pos, true);
      },
      (geoError) => {
        if (!this.isConnected) return;
        this.locating = false;
        this.error = {
          field: "none",
          message: GEO_ERROR_MESSAGES[geoError.code] || "No se pudo obtener tu ubicación actual.",
        };
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  private renderCoordInput(
    field: CoordField,
    label: string,
    placeholder: string,
    value: string,
  ) {
    const isInvalid =
      this.error !== undefined &&
      (this.error.field === field || this.error.field === "both");
    let describedBy: string | typeof nothing = nothing;
    if (isInvalid) {
      describedBy = ERROR_ID;
    }

    return html`
      <wa-input
        id=${`apiario-${field}`}
        data-testid=${`apiario-${field}`}
        name=${field}
        label=${label}
        inputmode="decimal"
        autocomplete="off"
        spellcheck="false"
        placeholder=${placeholder}
        aria-invalid=${String(isInvalid)}
        aria-describedby=${describedBy}
        .value=${value}
        @input=${(e: Event) => this.handleCoordinateInput(field, (e.target as HTMLInputElement).value)}
        @blur=${this.handleCoordinateBlur}
      ></wa-input>
    `;
  }

  private renderLimpiarButton() {
    if (!this.latText && !this.lngText) return nothing;
    return html`
      <wa-button
        type="button"
        size="small"
        variant="neutral"
        appearance="plain"
        data-testid="apiario-ubicacion-limpiar"
        @click=${() => this.reset()}
      >
        Limpiar
      </wa-button>
    `;
  }

  private renderError() {
    if (!this.error) return nothing;
    return html`
      <p id=${ERROR_ID} class="zi-mapa-picker__error wa-caption-s" data-testid="apiario-ubicacion-error">
        ${this.error.message}
      </p>
    `;
  }

  override render() {
    if (this.readonly) {
      if (!this.value) return nothing;

      return html`
        <div class="wa-stack wa-gap-xs">
          ${this.maps.render({
            value: this.value,
            readonly: true,
            markerTitle: this.markerTitle,
          })}
          <div>
            <wa-button
              size="small"
              variant="neutral"
              appearance="outlined"
              href=${`https://www.google.com/maps/search/?api=1&query=${this.value.lat},${this.value.lng}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <wa-icon slot="start" name="arrow-up-right-from-square"></wa-icon>
              Abrir en Google Maps
            </wa-button>
          </div>
        </div>
      `;
    }

    return html`
      <fieldset class="zi-mapa-picker wa-stack wa-gap-s">
        <legend class="wa-form-control-label">
          Ubicación <span aria-hidden="true" class="zi-required">*</span>
        </legend>

        ${this.maps.render({
          value: this.value,
          readonly: false,
          markerTitle: this.markerTitle,
        })}

        <div class="wa-cluster wa-gap-xs">
          <wa-button
            type="button"
            size="small"
            variant="neutral"
            appearance="outlined"
            data-testid="apiario-gps-btn"
            ?loading=${this.locating}
            @click=${this.handleUsarUbicacionActual}
          >
            <wa-icon slot="start" name="location-crosshairs"></wa-icon>
            Usar mi ubicación
          </wa-button>
          ${this.renderLimpiarButton()}
        </div>

        <div class="zi-mapa-picker__coords">
          ${this.renderCoordInput("lat", "Latitud", "-31.42010", this.latText)}
          ${this.renderCoordInput("lng", "Longitud", "-64.18878", this.lngText)}
        </div>

        <div aria-live="polite">
          ${this.renderError()}
        </div>
      </fieldset>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ubicacion-mapa-picker": UbicacionMapaPicker;
  }
}
