/**
 * Utilidades del dictado por voz.
 *
 * El reconocimiento de voz (Web Speech API) no está en los tipos de TypeScript,
 * así que se describen acá solo las partes que usamos. Las funciones de texto
 * son puras para poder probarlas sin micrófono.
 */

// ---------- Tipos mínimos de la Web Speech API ----------

export interface AlternativaReconocimiento {
    transcript: string;
    confidence: number;
}

export interface ResultadoReconocimiento {
    readonly isFinal: boolean;
    readonly length: number;
    readonly [indice: number]: AlternativaReconocimiento;
}

export interface EventoResultadoReconocimiento {
    readonly resultIndex: number;
    readonly results: {
        readonly length: number;
        readonly [indice: number]: ResultadoReconocimiento;
    };
}

export interface EventoErrorReconocimiento {
    readonly error: string;
}

export interface Reconocimiento {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((evento: EventoResultadoReconocimiento) => void) | null;
    onerror: ((evento: EventoErrorReconocimiento) => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
    abort(): void;
}

type ConstructorReconocimiento = new () => Reconocimiento;

/** Devuelve el reconocimiento de voz del navegador, o null si no existe. */
export function obtenerConstructorReconocimiento(): ConstructorReconocimiento | null {
    const w = window as unknown as {
        SpeechRecognition?: ConstructorReconocimiento;
        webkitSpeechRecognition?: ConstructorReconocimiento;
    };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// ---------- Funciones puras ----------

/**
 * Agrega una frase final a la lista. Ignora las vacías y, si la nueva repite
 * y extiende a la anterior ("hola" -> "hola cómo estás"), la reemplaza: algunos
 * navegadores móviles entregan resultados acumulativos y así evitamos duplicar texto.
 */
export function agregarFrase(frases: readonly string[], nueva: string): string[] {
    const frase = nueva.trim();
    if (frase === "") return [...frases];

    const anterior = frases[frases.length - 1];
    if (anterior !== undefined && frase.toLowerCase().startsWith(anterior.toLowerCase())) {
        return [...frases.slice(0, -1), frase];
    }
    return [...frases, frase];
}

/** Une el texto que ya estaba escrito con lo dictado, separado por un espacio. */
export function unirTranscripcion(base: string, frases: readonly string[]): string {
    return [base.trim(), ...frases.map((f) => f.trim())].filter((p) => p !== "").join(" ");
}

/** Mensaje legible para los códigos de error del reconocimiento de voz. */
export function mensajeDeErrorDictado(codigo: string): string {
    switch (codigo) {
        case "not-allowed":
        case "service-not-allowed":
            return "No hay permiso para usar el micrófono. Habilitalo en la configuración del navegador.";
        case "audio-capture":
            return "No se encontró un micrófono disponible.";
        case "network":
            return "El dictado necesita conexión a internet. Podés escribir la nota.";
        case "no-speech":
            return "No se escuchó nada. Probá de nuevo.";
        default:
            return `No se pudo dictar la nota (${codigo}). Podés escribirla.`;
    }
}