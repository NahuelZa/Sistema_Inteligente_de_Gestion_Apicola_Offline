import { describe, it, expect } from "vitest";
import { ApiarioModel, EstadoModelo, Ubicacion } from "../src/models";

describe("Ubicacion Value Object", () => {
  it("valida rangos en el constructor y redondea a 6 decimales", () => {
    const u = new Ubicacion(-31.4201234, -64.1888987);
    expect(u.lat).toBe(-31.420123);
    expect(u.lng).toBe(-64.188899);
    expect(u.toLiteral()).toEqual({ lat: -31.420123, lng: -64.188899 });

    expect(Ubicacion.esLatitudValida(-90)).toBe(true);
    expect(Ubicacion.esLatitudValida(90)).toBe(true);
    expect(Ubicacion.esLatitudValida(91)).toBe(false);
    expect(Ubicacion.esLatitudValida(NaN)).toBe(false);

    expect(Ubicacion.esLongitudValida(-180)).toBe(true);
    expect(Ubicacion.esLongitudValida(180)).toBe(true);
    expect(Ubicacion.esLongitudValida(-181)).toBe(false);

    expect(() => new Ubicacion(91, 0)).toThrow(RangeError);
    expect(() => new Ubicacion(0, -181)).toThrow(RangeError);
    expect(() => new Ubicacion(NaN, -64)).toThrow(RangeError);

    expect(Ubicacion.tryCreate(91, 0)).toBeUndefined();
    expect(Ubicacion.tryCreate(-31.4, -64.1)).toBeInstanceOf(Ubicacion);
  });

  it("construye instancias desde literales { lat, lng } y google.maps.LatLng", () => {
    expect(Ubicacion.from({ lat: -31.4201004, lng: -64.1887809 })?.toLiteral()).toEqual({
      lat: -31.4201,
      lng: -64.188781,
    });
    expect(
      Ubicacion.from({
        lat: () => -31.4201239,
        lng: () => -64.1888121,
      })?.toLiteral(),
    ).toEqual({
      lat: -31.420124,
      lng: -64.188812,
    });

    expect(Ubicacion.from(null)).toBeUndefined();
    expect(Ubicacion.from(undefined)).toBeUndefined();
  });

  it("formatea coordenadas a 5 decimales", () => {
    const a = new Ubicacion(-31.4201, -64.1888);
    expect(a.format()).toBe("-31.42010, -64.18880");
  });

  it("ApiarioModel encapsula Ubicacion y maneja datos inválidos", () => {
    const nuevo = new ApiarioModel({
      id: "ap-1",
      userId: "user-1",
      nombre: "Los Algarrobos",
      ubicacion: { lat: -31.4201, lng: -64.1888 },
      notas: "",
      estado: EstadoModelo.ACTIVO,
    });
    expect(nuevo.ubicacion).toBeInstanceOf(Ubicacion);
    expect(nuevo.ubicacionTexto()).toBe("-31.42010, -64.18880");

    const invalido = new ApiarioModel({
      id: "ap-2",
      userId: "user-1",
      nombre: "Sin ubicación válida",
      ubicacion: "Zona rural" as any,
      notas: "",
      estado: EstadoModelo.ACTIVO,
    });
    expect(invalido.ubicacion).toBeUndefined();
    expect(invalido.ubicacionTexto()).toBe("Sin ubicación");
  });
});
