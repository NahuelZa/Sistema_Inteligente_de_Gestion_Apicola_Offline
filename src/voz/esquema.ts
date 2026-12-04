/**
 * Contrato entre la IA y la aplicación para las notas de voz.
 *
 * Este módulo NO depende de Firebase ni de la interfaz, así que puede usarse
 * tanto en el navegador como en la función del servidor.
 *
 * Principio: la IA solo PROPONE. Este validador decide qué es aceptable:
 * descarta lo que no entiende, recorta lo excesivo, ignora campos desconocidos
 * y marca qué datos faltan o fueron asumidos, para que la persona los revise
 * en la pantalla de confirmación antes de guardar nada.
 */

export const TIPOS_ACCION = ["crear_apiario", "crear_colmena", "registrar_inspeccion"] as const;
export const POBLACIONES = ["baja", "media", "alta"] as const;
export const ESTADOS_SANITARIOS = ["bueno", "alerta", "enferma"] as const;

export type TipoAccion = (typeof TIPOS_ACCION)[number];
export type Poblacion = (typeof POBLACIONES)[number];
export type EstadoSanitario = (typeof ESTADOS_SANITARIOS)[number];

/** Mismo texto que usa el formulario de inspección cuando no se evaluaron enfermedades. */
export const ENFERMEDADES_NO_EVALUADO = "No evaluado";

export const LIMITES = {
    maxAcciones: 10,
    nombre: 100,
    ubicacion: 200,
    numeroColmena: 30,
    enfermedades: 200,
    notas: 1000,
} as const;

/** Identificadores cortos ("A1", "C3") que la IA usa para referirse a lo que ya existe. */
export interface CatalogoRefs {
    apiarios: readonly string[];
    colmenas: readonly string[];
}

export interface DatosCrearApiario {
    nombre?: string;
    ubicacion?: string;
    notas: string;
}

export interface DatosCrearColmena {
    apiarioRef?: string;
    numeroColmena?: string;
    fechaAlta: string;
    notas: string;
}

export interface DatosInspeccion {
    colmenaRef?: string;
    fecha: string;
    poblacion: Poblacion;
    reinaVista: boolean;
    tienePostura: boolean;
    estadoSanitario: EstadoSanitario;
    enfermedadesDetectadas: string;
    notas: string;
}

interface AccionBase {
    /** Datos obligatorios que la IA no pudo determinar: la persona debe completarlos. */
    faltantes: string[];
    /** Datos que la nota no mencionó y se completaron con el valor por defecto del formulario. */
    asumidos: string[];
}

export type AccionPropuesta =
    | (AccionBase & { tipo: "crear_apiario"; datos: DatosCrearApiario })
    | (AccionBase & { tipo: "crear_colmena"; datos: DatosCrearColmena })
    | (AccionBase & { tipo: "registrar_inspeccion"; datos: DatosInspeccion });

export interface ResultadoValidacion {
    acciones: AccionPropuesta[];
    /** Motivos legibles de lo que se descartó, para mostrar o registrar. */
    descartadas: string[];
}

// ---------- Utilidades de normalización ----------

type Json = Record<string, unknown>;

function esObjeto(v: unknown): v is Json {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Texto recortado y limitado; undefined si no es texto o queda vacío. */
function texto(v: unknown, max: number): string | undefined {
    if (typeof v !== "string") return undefined;
    const limpio = v.trim();
    return limpio === "" ? undefined : limpio.slice(0, max);
}

function enumerado<T extends string>(v: unknown, validos: readonly T[]): T | undefined {
    if (typeof v !== "string") return undefined;
    const normal = v.trim().toLowerCase();
    return (validos as readonly string[]).includes(normal) ? (normal as T) : undefined;
}

/** Solo acepta booleanos reales: no interpretamos "sí" ni "true" como texto. */
function booleano(v: unknown): boolean | undefined {
    return typeof v === "boolean" ? v : undefined;
}

/** Acepta solo referencias que existen en el catálogo enviado a la IA. */
function referencia(v: unknown, validas: readonly string[]): string | undefined {
    if (typeof v !== "string") return undefined;
    const ref = v.trim();
    return validas.includes(ref) ? ref : undefined;
}

function esFechaReal(v: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    const fecha = new Date(`${v}T00:00:00Z`);
    // Comparar de vuelta descarta fechas inexistentes como 2026-02-30
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === v;
}

/** Fecha válida y no futura; si no, se asume hoy y se avisa. */
function resolverFecha(v: unknown, hoy: string): { fecha: string; asumida: boolean } {
    if (typeof v === "string") {
        const f = v.trim();
        if (esFechaReal(f) && f <= hoy) return { fecha: f, asumida: false };
    }
    return { fecha: hoy, asumida: true };
}

// ---------- Validadores por tipo de acción ----------

function validarApiario(d: Json): AccionPropuesta {
    const nombre = texto(d["nombre"], LIMITES.nombre);
    const ubicacion = texto(d["ubicacion"], LIMITES.ubicacion);

    const faltantes: string[] = [];
    if (!nombre) faltantes.push("nombre");
    if (!ubicacion) faltantes.push("ubicacion");

    return {
        tipo: "crear_apiario",
        datos: { nombre, ubicacion, notas: texto(d["notas"], LIMITES.notas) ?? "" },
        faltantes,
        asumidos: [],
    };
}

function validarColmena(d: Json, catalogo: CatalogoRefs, hoy: string): AccionPropuesta {
    const apiarioRef = referencia(d["apiarioRef"], catalogo.apiarios);
    const numeroColmena = texto(d["numeroColmena"], LIMITES.numeroColmena);
    const { fecha, asumida } = resolverFecha(d["fechaAlta"], hoy);

    const faltantes: string[] = [];
    if (!apiarioRef) faltantes.push("apiarioRef");
    if (!numeroColmena) faltantes.push("numeroColmena");

    return {
        tipo: "crear_colmena",
        datos: {
            apiarioRef,
            numeroColmena,
            fechaAlta: fecha,
            notas: texto(d["notas"], LIMITES.notas) ?? "",
        },
        faltantes,
        asumidos: asumida ? ["fechaAlta"] : [],
    };
}

function validarInspeccion(d: Json, catalogo: CatalogoRefs, hoy: string): AccionPropuesta {
    const faltantes: string[] = [];
    const asumidos: string[] = [];

    const colmenaRef = referencia(d["colmenaRef"], catalogo.colmenas);
    if (!colmenaRef) faltantes.push("colmenaRef");

    const { fecha, asumida } = resolverFecha(d["fecha"], hoy);
    if (asumida) asumidos.push("fecha");

    let poblacion = enumerado(d["poblacion"], POBLACIONES);
    if (!poblacion) {
        poblacion = "media";
        asumidos.push("poblacion");
    }

    let reinaVista = booleano(d["reinaVista"]);
    if (reinaVista === undefined) {
        reinaVista = false;
        asumidos.push("reinaVista");
    }

    let tienePostura = booleano(d["tienePostura"]);
    if (tienePostura === undefined) {
        tienePostura = false;
        asumidos.push("tienePostura");
    }

    let estadoSanitario = enumerado(d["estadoSanitario"], ESTADOS_SANITARIOS);
    if (!estadoSanitario) {
        estadoSanitario = "bueno";
        asumidos.push("estadoSanitario");
    }

    // Si no se mencionaron enfermedades, no afirmamos "ninguna": no se evaluó.
    let enfermedadesDetectadas = texto(d["enfermedadesDetectadas"], LIMITES.enfermedades);
    if (!enfermedadesDetectadas) {
        enfermedadesDetectadas = ENFERMEDADES_NO_EVALUADO;
        asumidos.push("enfermedadesDetectadas");
    }

    return {
        tipo: "registrar_inspeccion",
        datos: {
            colmenaRef,
            fecha,
            poblacion,
            reinaVista,
            tienePostura,
            estadoSanitario,
            enfermedadesDetectadas,
            notas: texto(d["notas"], LIMITES.notas) ?? "",
        },
        faltantes,
        asumidos,
    };
}

// ---------- Punto de entrada ----------

/**
 * Valida y normaliza la respuesta cruda de la IA.
 * @param raw Lo que devolvió la IA (ya parseado de JSON, de contenido desconocido).
 * @param catalogo Referencias que se le enviaron a la IA ("A1", "C3"...).
 * @param hoy Fecha de hoy en formato AAAA-MM-DD (hora local del usuario).
 */
export function validarRespuestaIA(
    raw: unknown,
    catalogo: CatalogoRefs,
    hoy: string
): ResultadoValidacion {
    const resultado: ResultadoValidacion = { acciones: [], descartadas: [] };
    const lista = esObjeto(raw) ? raw["acciones"] : undefined;

    if (!Array.isArray(lista)) {
        resultado.descartadas.push("La respuesta de la IA no tiene el formato esperado.");
        return resultado;
    }

    for (let i = 0; i < lista.length; i++) {
        if (i >= LIMITES.maxAcciones) {
            resultado.descartadas.push(
                `Se ignoraron las acciones a partir de la ${LIMITES.maxAcciones + 1} (máximo ${LIMITES.maxAcciones}).`
            );
            break;
        }

        const item: unknown = lista[i];
        const n = i + 1;

        if (!esObjeto(item)) {
            resultado.descartadas.push(`Acción ${n}: formato inválido.`);
            continue;
        }

        const datos = esObjeto(item["datos"]) ? item["datos"] : {};

        switch (item["tipo"]) {
            case "crear_apiario":
                resultado.acciones.push(validarApiario(datos));
                break;
            case "crear_colmena":
                resultado.acciones.push(validarColmena(datos, catalogo, hoy));
                break;
            case "registrar_inspeccion":
                resultado.acciones.push(validarInspeccion(datos, catalogo, hoy));
                break;
            default:
                resultado.descartadas.push(`Acción ${n}: tipo no reconocido.`);
        }
    }

    return resultado;
}