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
  LISTADO: "apiarios",
  MAS: "mas",
  INICIO: "inicio",
  PROXIMAMENTE: "proximamente",
} as const;

export type ViewType = (typeof VIEWS)[keyof typeof VIEWS];

export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  APIARIO: "/apiario",
  COLMENA: "/colmena",
  INSPECCION: "/inspeccion",
  NUEVA_INSPECCION: "/nueva-inspeccion",
  TRASLADO: "/traslado",
  COLMENAS: "/colmenas",
  APIARIOS: "/apiarios",
  INSPECCIONES: "/inspecciones",
  LISTADO_APIARIOS: "/apiarios",
  LISTADO_COLMENAS: "/colmenas",
  LISTADO_INSPECCIONES: "/inspecciones",
  LISTADO: "/listado",
  MAS: "/mas"
} as const;

export const COLLECTIONS = {
  APIARIOS: "apiarios",
  COLMENAS: "colmenas",
  INSPECCIONES: "inspecciones",
  HISTORIAL_TRASLADOS: "historial_traslados",
} as const;
