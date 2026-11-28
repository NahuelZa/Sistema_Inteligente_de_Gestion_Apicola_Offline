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