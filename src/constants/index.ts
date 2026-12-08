export * from "./secciones";

export const VIEWS = {
  LOGIN: "login",
  APIARIO: "apiario",
  COLMENA: "colmena",
  INSPECCION: "inspeccion",
  TRASLADO: "traslado",
  LISTADO_APIARIOS: "apiarios",
  LISTADO_COLMENAS: "colmenas",
  LISTADO_INSPECCIONES: "inspecciones",
  MAS: "mas",
  INICIO: "inicio",
  PROXIMAMENTE: "proximamente",
  NOTA_VOZ: "nota-voz"
} as const;

export type ViewType = (typeof VIEWS)[keyof typeof VIEWS];

export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  APIARIO: "/apiario",
  COLMENA: "/colmena",
  INSPECCION: "/inspeccion",
  TRASLADO: "/traslado",
  LISTADO_APIARIOS: "/apiarios",
  LISTADO_COLMENAS: "/colmenas",
  LISTADO_INSPECCIONES: "/inspecciones",
  LISTADO: "/listado",
  MAS: "/mas",
  NOTA_VOZ: "/nota-voz",
  OTRO: "/*"
} as const;

export const COLLECTIONS = {
  APIARIOS: "apiarios",
  COLMENAS: "colmenas",
  INSPECCIONES: "inspecciones",
  HISTORIAL_TRASLADOS: "historial_traslados",
} as const;
