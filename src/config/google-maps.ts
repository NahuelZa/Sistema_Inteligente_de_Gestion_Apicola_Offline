import { conTimeout } from "../utils";

export type MapsLoadStatus =
  | "loading"
  | "ready"
  | "missing-key"
  | "offline"
  | "auth-error"
  | "error";

const SCRIPT_ID = "google-maps-js-api";
const CALLBACK_NAME = "__ziumenGoogleMapsReady";
const LOAD_TIMEOUT_MS = 15_000;

// `<gmp-advanced-marker>` exige un map-id en `<gmp-map>`; "DEMO_MAP_ID" es el fallback de Google para desarrollo.
export const GOOGLE_MAPS_MAP_ID =
  import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim() || "DEMO_MAP_ID";

// Promesa compartida en vuelo: evita inyectar varios `<script>` si se montan varios mapas antes de que termine la descarga.
let loadingPromise: Promise<MapsLoadStatus> | undefined;
let authFailed = false;
const authFailureListeners = new Set<() => void>();

// Google Maps no rechaza promesas ante una clave inválida o restringida; invoca `window.gm_authFailure()` globalmente.
function handleAuthFailure(): void {
  authFailed = true;
  loadingPromise = undefined;
  for (const listener of authFailureListeners) {
    listener();
  }
}

async function loadLibraries(apiKey: string): Promise<MapsLoadStatus> {
  // Elimina restos de un `<script>` previo que haya fallado o vencido por timeout antes de reintentar.
  document.getElementById(SCRIPT_ID)?.remove();

  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.src =
    `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}` +
    `&libraries=maps,marker&loading=async&v=weekly&callback=${CALLBACK_NAME}`;

  // Google ejecuta `window[CALLBACK_NAME]` cuando termina de inicializar el cargador principal (`loading=async`).
  await new Promise<void>((resolve, reject) => {
    window[CALLBACK_NAME] = () => resolve();
    script.addEventListener(
      "error",
      () => reject(new Error("Error al descargar Google Maps JS API")),
      { once: true },
    );
    document.head.appendChild(script);
  });

  // Con `loading=async`, el callback se dispara antes de registrar los Web Components;
  // `importLibrary` solicita cada librería y `whenDefined` espera a que `<gmp-*>` quede definido en el DOM.
  if (typeof window.google?.maps?.importLibrary === "function") {
    await Promise.all([
      window.google.maps.importLibrary("maps"),
      window.google.maps.importLibrary("marker"),
    ]);
  }

  await Promise.all([
    customElements.whenDefined("gmp-map"),
    customElements.whenDefined("gmp-advanced-marker"),
  ]);

  if (authFailed) return "auth-error";
  return "ready";
}

async function executeLoad(apiKey: string): Promise<MapsLoadStatus> {
  try {
    // Evita que la app quede bloqueada en skeleton si la red móvil se cuelga sin emitir `error`.
    return await conTimeout(loadLibraries(apiKey), LOAD_TIMEOUT_MS);
  } catch (error) {
    console.warn("No se pudo cargar Google Maps:", error);
    document.getElementById(SCRIPT_ID)?.remove();
    // Libera `loadingPromise` para permitir un reintento cuando vuelva la conexión.
    loadingPromise = undefined;
    if (navigator.onLine) return "error";
    return "offline";
  } finally {
    delete window[CALLBACK_NAME];
  }
}

/**
 * Suscribe un controlador a rechazos tardíos de la API key (`window.gm_authFailure`).
 */
export function onGoogleMapsAuthFailure(listener: () => void): () => void {
  authFailureListeners.add(listener);
  window.gm_authFailure = handleAuthFailure;
  return () => {
    authFailureListeners.delete(listener);
  };
}

/**
 * Carga asíncronamente Google Maps JS API y registra `<gmp-map>` y `<gmp-advanced-marker>`.
 */
export async function loadGoogleMaps(): Promise<MapsLoadStatus> {
  if (authFailed) return "auth-error";
  if (customElements.get("gmp-map") && customElements.get("gmp-advanced-marker")) {
    return "ready";
  }

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) return "missing-key";
  if (!navigator.onLine) return "offline";

  // Si ya hay una carga en curso, las llamadas simultáneas esperan esa misma promesa en lugar de duplicar el `<script>`.
  if (!loadingPromise) {
    loadingPromise = executeLoad(apiKey);
  }

  return loadingPromise;
}
