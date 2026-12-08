import { describe, it, expect } from "vitest";
import { validarRespuestaIA, LIMITES, ENFERMEDADES_NO_EVALUADO } from "../src/voz/esquema";
import { agregarFrase, unirTranscripcion, mensajeDeErrorDictado } from "../src/voz/dictado";
const HOY = "2026-12-03";
const CATALOGO = { apiarios: ["A1", "A2"], colmenas: ["C1", "C2"] };
const validar = (raw: unknown) => validarRespuestaIA(raw, CATALOGO, HOY);

const inspeccionCompleta = {
    tipo: "registrar_inspeccion",
    datos: {
        colmenaRef: "C1",
        fecha: "2026-12-02",
        poblacion: "alta",
        reinaVista: true,
        tienePostura: true,
        estadoSanitario: "alerta",
        enfermedadesDetectadas: "Varroa",
        notas: "Varroa en los marcos laterales",
    },
};

const datosDe = (r: ReturnType<typeof validar>, i = 0) =>
    r.acciones[i].datos as unknown as Record<string, unknown>;

describe("validarRespuestaIA - formato general", () => {
    it("acepta una respuesta completa con las tres acciones", () => {
        const r = validar({
            acciones: [
                { tipo: "crear_apiario", datos: { nombre: "Sur", ubicacion: "Ruta 12 km 4", notas: "" } },
                { tipo: "crear_colmena", datos: { apiarioRef: "A1", numeroColmena: "COL-015", fechaAlta: "2026-12-01", notas: "" } },
                inspeccionCompleta,
            ],
        });

        expect(r.descartadas).toEqual([]);
        expect(r.acciones.map((a) => a.tipo)).toEqual(["crear_apiario", "crear_colmena", "registrar_inspeccion"]);
        r.acciones.forEach((a) => {
            expect(a.faltantes).toEqual([]);
            expect(a.asumidos).toEqual([]);
        });
    });

    it.each([null, undefined, "texto", 42, [], {}, { acciones: "x" }])(
        "rechaza una respuesta con formato inválido (%o)",
        (raw) => {
            const r = validar(raw);
            expect(r.acciones).toEqual([]);
            expect(r.descartadas).toHaveLength(1);
        }
    );

    it("descarta tipos desconocidos y elementos inválidos, pero conserva lo válido", () => {
        const r = validar({
            acciones: [{ tipo: "borrar_todo", datos: {} }, "hola", inspeccionCompleta],
        });

        expect(r.acciones).toHaveLength(1);
        expect(r.descartadas).toHaveLength(2);
    });

    it("limita la cantidad de acciones", () => {
        const r = validar({ acciones: Array.from({ length: 12 }, () => inspeccionCompleta) });

        expect(r.acciones).toHaveLength(LIMITES.maxAcciones);
        expect(r.descartadas).toHaveLength(1);
    });

    it("ignora campos que la IA no debería poder fijar", () => {
        const r = validar({
            acciones: [
                { tipo: "crear_apiario", datos: { nombre: "Sur", ubicacion: "x", userId: "otro", estado: "inactivo", id: "abc" } },
            ],
        });

        const datos = datosDe(r);
        expect(datos).not.toHaveProperty("userId");
        expect(datos).not.toHaveProperty("estado");
        expect(datos).not.toHaveProperty("id");
    });

    it("recorta los textos demasiado largos", () => {
        const r = validar({
            acciones: [
                { tipo: "crear_apiario", datos: { nombre: "n".repeat(500), ubicacion: "u", notas: "x".repeat(5000) } },
            ],
        });

        const datos = datosDe(r);
        expect((datos.nombre as string).length).toBe(LIMITES.nombre);
        expect((datos.notas as string).length).toBe(LIMITES.notas);
    });
});

describe("validarRespuestaIA - crear apiario y colmena", () => {
    it("marca como faltantes el nombre y la ubicación del apiario", () => {
        const r = validar({ acciones: [{ tipo: "crear_apiario" }] });

        expect(r.acciones[0].faltantes).toEqual(["nombre", "ubicacion"]);
        expect(datosDe(r).notas).toBe("");
    });

    it("marca como faltante un apiario que no existe en el catálogo", () => {
        const r = validar({
            acciones: [{ tipo: "crear_colmena", datos: { apiarioRef: "A9", numeroColmena: "COL-1" } }],
        });

        expect(r.acciones[0].faltantes).toEqual(["apiarioRef"]);
        expect(datosDe(r).apiarioRef).toBeUndefined();
    });

    it("marca como faltante el número de la colmena y asume la fecha de alta", () => {
        const r = validar({ acciones: [{ tipo: "crear_colmena", datos: { apiarioRef: "A1" } }] });

        expect(r.acciones[0].faltantes).toEqual(["numeroColmena"]);
        expect(r.acciones[0].asumidos).toEqual(["fechaAlta"]);
        expect(datosDe(r).fechaAlta).toBe(HOY);
    });
});

describe("validarRespuestaIA - inspección", () => {
    it("normaliza mayúsculas y espacios en los valores permitidos", () => {
        const r = validar({
            acciones: [{ tipo: "registrar_inspeccion", datos: { ...inspeccionCompleta.datos, poblacion: " ALTA ", estadoSanitario: "Enferma" } }],
        });

        expect(datosDe(r).poblacion).toBe("alta");
        expect(datosDe(r).estadoSanitario).toBe("enferma");
    });

    it("completa con valores por defecto y los marca como asumidos", () => {
        const r = validar({
            acciones: [
                { tipo: "registrar_inspeccion", datos: { colmenaRef: "C1", poblacion: "enorme", estadoSanitario: "mal", reinaVista: "si" } },
            ],
        });

        const datos = datosDe(r);
        expect(datos.poblacion).toBe("media");
        expect(datos.estadoSanitario).toBe("bueno");
        expect(datos.reinaVista).toBe(false);
        expect(datos.tienePostura).toBe(false);
        expect(datos.fecha).toBe(HOY);
        expect(r.acciones[0].asumidos).toEqual([
            "fecha", "poblacion", "reinaVista", "tienePostura", "estadoSanitario", "enfermedadesDetectadas",
        ]);
        expect(r.acciones[0].faltantes).toEqual([]);
    });

    it("no afirma 'ninguna enfermedad' si no se mencionaron: queda como No evaluado", () => {
        const r = validar({ acciones: [{ tipo: "registrar_inspeccion", datos: { colmenaRef: "C1" } }] });

        expect(datosDe(r).enfermedadesDetectadas).toBe(ENFERMEDADES_NO_EVALUADO);
    });

    it("marca como faltante una colmena que no existe en el catálogo", () => {
        const r = validar({
            acciones: [{ tipo: "registrar_inspeccion", datos: { ...inspeccionCompleta.datos, colmenaRef: "C99" } }],
        });

        expect(r.acciones[0].faltantes).toEqual(["colmenaRef"]);
        expect(datosDe(r).colmenaRef).toBeUndefined();
    });

    it.each([
        ["texto no fecha", "ayer"],
        ["fecha futura", "2027-01-01"],
        ["fecha inexistente", "2026-02-30"],
    ])("reemplaza %s por hoy y lo marca como asumido", (_nombre, fecha) => {
        const r = validar({
            acciones: [{ tipo: "registrar_inspeccion", datos: { ...inspeccionCompleta.datos, fecha } }],
        });

        expect(datosDe(r).fecha).toBe(HOY);
        expect(r.acciones[0].asumidos).toContain("fecha");
    });

    it("conserva una fecha pasada válida", () => {
        const r = validar({
            acciones: [{ tipo: "registrar_inspeccion", datos: { ...inspeccionCompleta.datos, fecha: "2026-11-30" } }],
        });

        expect(datosDe(r).fecha).toBe("2026-11-30");
        expect(r.acciones[0].asumidos).not.toContain("fecha");
    });
});
describe("dictado - funciones de texto", () => {
    it("agrega frases en orden e ignora las vacías", () => {
        let frases: string[] = [];
        frases = agregarFrase(frases, "Revisé la colmena tres");
        frases = agregarFrase(frases, "   ");
        frases = agregarFrase(frases, " hay varroa ");

        expect(frases).toEqual(["Revisé la colmena tres", "hay varroa"]);
    });

    it("reemplaza la frase anterior si la nueva la repite y la extiende", () => {
        let frases: string[] = [];
        frases = agregarFrase(frases, "hola");
        frases = agregarFrase(frases, "Hola cómo estás");

        expect(frases).toEqual(["Hola cómo estás"]);
    });

    it("no reemplaza si la nueva frase no empieza igual", () => {
        const frases = agregarFrase(["la población es alta"], "vi la reina");

        expect(frases).toEqual(["la población es alta", "vi la reina"]);
    });

    it("no modifica la lista original", () => {
        const original = ["uno"];
        agregarFrase(original, "dos");

        expect(original).toEqual(["uno"]);
    });

    it("une lo escrito con lo dictado sin espacios sobrantes", () => {
        expect(unirTranscripcion("", ["hola", "mundo"])).toBe("hola mundo");
        expect(unirTranscripcion("  Revisé ", ["la colmena 3"])).toBe("Revisé la colmena 3");
        expect(unirTranscripcion("solo escrito", [])).toBe("solo escrito");
    });

    it("traduce los errores conocidos y menciona el código de los desconocidos", () => {
        expect(mensajeDeErrorDictado("not-allowed")).toContain("micrófono");
        expect(mensajeDeErrorDictado("network")).toContain("internet");
        expect(mensajeDeErrorDictado("raro")).toContain("raro");
    });
});