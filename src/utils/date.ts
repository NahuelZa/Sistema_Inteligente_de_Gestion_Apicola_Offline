/**
 * Retorna una fecha en formato estándar ISO local 'YYYY-MM-DD'.
 * @param date Instancia de fecha base (por defecto: fecha actual).
 */
export function getTodayDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Normaliza una fecha `YYYY-MM-DD` a medianoche local (`YYYY-MM-DDT00:00:00`)
 * para evitar corrimientos de día al parsearla como UTC.
 */
export function toLocalIsoDateTime(isoDate: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? `${isoDate}T00:00:00` : isoDate;
}

/**
 * Formatea una fecha ISO (`YYYY-MM-DD` o timestamp) en hora local para evitar
 * corrimientos de día causados por la interpretación UTC de `new Date("YYYY-MM-DD")`.
 */
export function formatLocalDate(
  isoDate: string,
  locale = "es-AR",
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
  }
): string {
  const normalized = toLocalIsoDateTime(isoDate);
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return date.toLocaleDateString(locale, options);
}
