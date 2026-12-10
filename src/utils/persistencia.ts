export type ResultadoGuardado = "sincronizado" | "local";

/**
 * Ejecuta una operación de escritura de Firestore interpretando bien el modo offline.
 *
 * - Si resuelve a tiempo: el servidor confirmó -> "sincronizado".
 * - Si salta el TimeoutError: el dato quedó en la cola local (IndexedDB)
 *   pendiente de subir -> "local". Es un caso normal sin señal, no un error.
 * - Cualquier otro error (permisos, usuario no autenticado, fallo de
 *   IndexedDB) se relanza para que el formulario NO se limpie y avise.
 */
export async function guardarConSoporteOffline(
    operacion: () => Promise<unknown>
): Promise<ResultadoGuardado> {
    try {
        await operacion();
        return "sincronizado";
    } catch (error) {
        if (error instanceof Error && error.name === "TimeoutError") {
            return "local";
        }
        throw error;
    }
}

/**
 * Ejecuta una operación de escritura y llama al callback correspondiente
 * según quede guardada localmente o se confirme la sincronización.
 */
export async function intentarOffline<T>(
    operacion: () => Promise<T>,
    onLocal: () => void | Promise<void>,
    onSincronizado: (resultado: T) => void | Promise<void>
): Promise<ResultadoGuardado> {
    let resultado: T;

    try {
        resultado = await operacion();
    } catch (error) {
        if (error instanceof Error && error.name === "TimeoutError") {
            await onLocal();
            return "local";
        }
        throw error;
    }

    await onSincronizado(resultado);
    return "sincronizado";
}

/**
 * Compite una promesa contra un temporizador. Si vence, rechaza con un
 * TimeoutError (reconocible por guardarConSoporteOffline). La operación
 * original NO se cancela: sigue su curso en segundo plano.
 */
export function conTimeout<T>(promesa: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => {
            const err = new Error(`Timeout: la operación tardó más de ${ms / 1000}s en responder.`);
            err.name = "TimeoutError";
            reject(err);
        }, ms);

        promesa.then(
            (valor) => { clearTimeout(timer); resolve(valor); },
            (error) => { clearTimeout(timer); reject(error); }
        );
    });
}