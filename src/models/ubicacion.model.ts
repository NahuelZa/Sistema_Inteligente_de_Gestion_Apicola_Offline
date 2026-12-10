export interface UbicacionMapa {
  lat: number;
  lng: number;
}

type UbicacionInput = UbicacionMapa | { lat(): number; lng(): number };

function redondear(valor: number): number {
  return Math.round(valor * 1e6) / 1e6;
}

/**
 * Value Object inmutable que representa una coordenada geográfica válida.
 */
export class Ubicacion implements UbicacionMapa {
  public readonly lat: number;
  public readonly lng: number;

  constructor(lat: number, lng: number) {
    if (!Ubicacion.esLatitudValida(lat) || !Ubicacion.esLongitudValida(lng)) {
      throw new RangeError(`Coordenadas inválidas: (${lat}, ${lng})`);
    }
    this.lat = redondear(lat);
    this.lng = redondear(lng);
  }

  public static esLatitudValida(lat: number): boolean {
    return Number.isFinite(lat) && lat >= -90 && lat <= 90;
  }

  public static esLongitudValida(lng: number): boolean {
    return Number.isFinite(lng) && lng >= -180 && lng <= 180;
  }

  public static tryCreate(lat: number, lng: number): Ubicacion | undefined {
    if (!Ubicacion.esLatitudValida(lat) || !Ubicacion.esLongitudValida(lng)) {
      return undefined;
    }
    return new Ubicacion(lat, lng);
  }

  public static from(valor?: UbicacionInput | null): Ubicacion | undefined {
    if (!valor || typeof valor !== "object") return undefined;
    if (typeof valor.lat === "function" && typeof valor.lng === "function") {
      return Ubicacion.tryCreate(valor.lat(), valor.lng());
    }
    if (typeof valor.lat === "number" && typeof valor.lng === "number") {
      return Ubicacion.tryCreate(valor.lat, valor.lng);
    }
    return undefined;
  }

  public toLiteral(): UbicacionMapa {
    return { lat: this.lat, lng: this.lng };
  }

  public format(): string {
    return `${this.lat.toFixed(5)}, ${this.lng.toFixed(5)}`;
  }
}
