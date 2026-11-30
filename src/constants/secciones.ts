export interface SeccionProximamente {
    id: string;
    titulo: string;
    descripcion: string;
    icono: string;
    ruta: string;
}

/**
 * Funciones del diseño que todavía no tienen backend.
 * Cada una aparece en el menú "Más" y abre una pantalla "En construcción".
 */
export const SECCIONES_PROXIMAMENTE: SeccionProximamente[] = [
    { id: "tareas", titulo: "Tareas", icono: "list-check", ruta: "/mas/tareas",
        descripcion: "Organizá tus pendientes y recordatorios del apiario." },
    { id: "calendario", titulo: "Calendario", icono: "calendar-days", ruta: "/mas/calendario",
        descripcion: "Visualizá tus revisiones y cosechas por fecha." },
    { id: "reportes", titulo: "Reportes", icono: "chart-column", ruta: "/mas/reportes",
        descripcion: "Estadísticas de producción y estado de tus colmenas." },
    { id: "produccion", titulo: "Producción", icono: "jar", ruta: "/mas/produccion",
        descripcion: "Registrá tus cosechas de miel y compará temporadas." },
    { id: "reinas", titulo: "Reinas", icono: "crown", ruta: "/mas/reinas",
        descripcion: "Seguimiento de reinas, edad y cambios por colmena." },
    { id: "mapa", titulo: "Mapa del apiario", icono: "map-location-dot", ruta: "/mas/mapa",
        descripcion: "Ubicá tus apiarios en el mapa con coordenadas GPS." },
    { id: "qr", titulo: "Escaneo de QR", icono: "qrcode", ruta: "/mas/qr",
        descripcion: "Abrí el historial de una colmena escaneando su código." },
    { id: "configuracion", titulo: "Configuración", icono: "gear", ruta: "/mas/configuracion",
        descripcion: "Preferencias de la cuenta y de la aplicación." },
];