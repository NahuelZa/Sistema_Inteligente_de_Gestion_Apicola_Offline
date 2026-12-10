import {html, LitElement, nothing} from "lit";
import {customElement, property} from "lit/decorators.js";
import {ROUTES} from "../../constants";
import {dispatchNavigate} from "../../utils";
import {authService, inspeccionService, trasladoService} from "../../services";
import {FirestoreController} from "../../controllers";
import type {
    ApiarioModel,
    ColmenaModel,
    HistorialTrasladoModel,
    InspeccionModel,
    ModeloBase,
} from "../../models";

type EstadoSanitario = InspeccionModel["estadoSanitario"];

interface Actividad {
    id: string;
    tipo: "inspeccion" | "traslado";
    orden: string;
    titulo: string;
    detalle: string;
    estado?: EstadoSanitario;
}

const ESTADOS: Record<EstadoSanitario, { label: string; variant: string }> = {
    bueno: {label: "Bueno", variant: "success"},
    alerta: {label: "Alerta", variant: "warning"},
    enferma: {label: "Enferma", variant: "danger"},
};

/**
 * Pantalla de Inicio: resumen del apiario del usuario.
 * Recibe apiarios y colmenas por propiedades (los carga el router) y carga
 * por su cuenta inspecciones y traslados. No escribe nada: solo lee.
 */
@customElement("inicio-view")
export class InicioView extends LitElement {
    @property({type: Array}) apiarios: ModeloBase[] = [];
    @property({type: Array}) colmenas: ModeloBase[] = [];

    private inspeccionesListas = false;
    private trasladosListos = false;

    private inspeccionesCtrl = new FirestoreController(this, inspeccionService, {
        onSuccess: () => { this.inspeccionesListas = true; },
    });
    private trasladosCtrl = new FirestoreController(this, trasladoService, {
        onSuccess: () => { this.trasladosListos = true; },
    });

    override createRenderRoot() {
        return this;
    }

    // ---------- Datos derivados ----------

    private get apiariosActivos(): ApiarioModel[] {
        return (this.apiarios as ApiarioModel[]).filter((a) => a.esActivo());
    }

    private get colmenasActivas(): ColmenaModel[] {
        return (this.colmenas as ColmenaModel[]).filter((c) => c.esActivo());
    }

    private get inspeccionesActivas(): InspeccionModel[] {
        return (this.inspeccionesCtrl.value as InspeccionModel[]).filter((i) => i.esActivo());
    }

    private nombreApiario(id?: string): string {
        const a = (this.apiarios as ApiarioModel[]).find((x) => x.id === id);
        return a ? a.nombre : "Apiario no encontrado";
    }

    private numeroColmena(id: string): string {
        const c = (this.colmenas as ColmenaModel[]).find((x) => x.id === id);
        return c ? c.numeroColmena : "—";
    }

    private fechaDesdeHaceDias(dias: number): string {
        const d = new Date();
        d.setDate(d.getDate() - dias);
        return d.toLocaleDateString("sv-SE"); // formato AAAA-MM-DD en hora local
    }

    private inspeccionesRecientes(): number {
        const desde = this.fechaDesdeHaceDias(30);
        return this.inspeccionesActivas.filter((i) => i.fecha >= desde).length;
    }

    /** Colmenas activas cuya última inspección no fue "bueno". */
    private colmenasEnAlerta(): number {
        const ultima = new Map<string, InspeccionModel>();
        for (const i of this.inspeccionesActivas) {
            const previa = ultima.get(i.colmenaId);
            const clave = `${i.fecha}|${i.createdAtLocal}`;
            if (!previa || clave > `${previa.fecha}|${previa.createdAtLocal}`) {
                ultima.set(i.colmenaId, i);
            }
        }
        const activas = new Set(this.colmenasActivas.map((c) => c.id));
        let cantidad = 0;
        for (const [colmenaId, inspeccion] of ultima) {
            if (activas.has(colmenaId) && inspeccion.estadoSanitario !== "bueno") cantidad++;
        }
        return cantidad;
    }

    private actividades(): Actividad[] {
        const inspecciones: Actividad[] = this.inspeccionesActivas.map((i) => ({
            id: i.id,
            tipo: "inspeccion",
            orden: `${i.fecha}|${i.createdAtLocal}`,
            titulo: `Inspección · Colmena ${this.numeroColmena(i.colmenaId)}`,
            detalle: `${i.fecha} · ${this.nombreApiario(i.apiarioId)}`,
            estado: i.estadoSanitario,
        }));

        const traslados: Actividad[] = (this.trasladosCtrl.value as HistorialTrasladoModel[]).map((t) => ({
            id: t.id,
            tipo: "traslado",
            orden: `${t.fecha}|${t.createdAtLocal}`,
            titulo: `Traslado · Colmena ${t.numeroColmena ?? this.numeroColmena(t.colmenaId)}`,
            detalle: `${t.fecha} · ${this.nombreApiario(t.apiarioOrigenId)} → ${this.nombreApiario(t.apiarioDestinoId)}`,
        }));

        return [...inspecciones, ...traslados]
            .sort((a, b) => b.orden.localeCompare(a.orden))
            .slice(0, 6);
    }

    private get nombreUsuario(): string {
        const email = authService.getCurrentUser()?.email ?? "";
        return email.split("@")[0] || "apicultor";
    }

    private get cargando(): boolean {
        return !(this.inspeccionesListas && this.trasladosListos);
    }

    private get conError(): boolean {
        return (
            (this.inspeccionesCtrl.status === "error" && !this.inspeccionesListas) ||
            (this.trasladosCtrl.status === "error" && !this.trasladosListos)
        );
    }

    // ---------- Acciones ----------

    private ir(ruta: string): void {
        dispatchNavigate(this, ruta);
    }

    private recargar(): void {
        this.inspeccionesCtrl.loadDocuments().catch(console.error);
        this.trasladosCtrl.loadDocuments().catch(console.error);
    }

    // ---------- Render ----------

    private renderStat(
        id: string, icono: string, tonoClass: string, valor: number,
        etiqueta: string, detalle: string, ruta: string
    ) {
        return html`
            <button type="button" class="wa-stack wa-gap-3xs wa-border-radius-l zi-stat" data-testid="stat-${id}" @click=${() => this.ir(ruta)}>
                <wa-avatar shape="rounded" class="${tonoClass} zi-avatar-tone zi-stat__icono" label=${etiqueta}>
                    <wa-icon slot="icon" name=${icono}></wa-icon>
                </wa-avatar>
                <wa-number-ticker class="wa-heading-2xl" .value=${valor} duration="600" eager></wa-number-ticker>
                <span class="wa-body-s wa-font-weight-semibold">${etiqueta}</span>
                <span class="wa-caption-xs">${detalle}</span>
            </button>
        `;
    }

    private renderActividad(a: Actividad) {
        const estado = a.estado ? ESTADOS[a.estado] : null;
        return html`
            <li class="wa-cluster wa-flex-nowrap wa-gap-m zi-actividad" data-testid="actividad-${a.tipo}">
                <wa-avatar
                    shape="circle"
                    class="${a.tipo === "inspeccion" ? "wa-brand" : "zi-tone-info"} zi-avatar-tone zi-actividad__icono"
                    label=${a.tipo === "inspeccion" ? "Inspección" : "Traslado"}
                >
                    <wa-icon slot="icon" name=${a.tipo === "inspeccion" ? "clipboard-check" : "truck"}></wa-icon>
                </wa-avatar>
                <div class="wa-stack wa-gap-3xs zi-flex-1">
                    <div class="wa-body-s wa-font-weight-semibold">${a.titulo}</div>
                    <div class="wa-caption-s wa-text-truncate">${a.detalle}</div>
                </div>
                ${estado
            ? html`<wa-badge variant=${estado.variant} appearance="accent" size="small">${estado.label}</wa-badge>`
            : nothing}
            </li>
        `;
    }

    override render() {
        if (this.conError) {
            return html`
                <listado-error
                    .errorTitle=${"No se pudo cargar el resumen"}
                    .errorDescription=${"Revisá tu conexión e intentá nuevamente."}
                    @listado-retry=${this.recargar}
                ></listado-error>
            `;
        }

        if (this.cargando) {
            return html`<listado-pending .loadingText=${"Cargando resumen..."}></listado-pending>`;
        }

        const actividades = this.actividades();

        return html`
            <section class="wa-stack wa-gap-l" data-testid="inicio-view">
                <div class="wa-stack wa-gap-3xs">
                    <h2 class="wa-heading-xl" data-testid="inicio-saludo">Bienvenido, ${this.nombreUsuario}</h2>
                    <p class="wa-caption-m wa-text-capitalize">
                        <wa-format-date
                            lang="es-AR"
                            weekday="long"
                            day="numeric"
                            month="long"
                            year="numeric"
                        ></wa-format-date>
                    </p>
                </div>

                <div class="wa-grid zi-stats">
                    ${this.renderStat("apiarios", "cubes-stacked", "wa-brand", this.apiariosActivos.length,
            "Apiarios", "activos", ROUTES.LISTADO_APIARIOS)}
                    ${this.renderStat("colmenas", "cube", "wa-success", this.colmenasActivas.length,
            "Colmenas", "activas", ROUTES.LISTADO_COLMENAS)}
                    ${this.renderStat("inspecciones", "clipboard-check", "zi-tone-info", this.inspeccionesRecientes(),
            "Inspecciones", "últimos 30 días", ROUTES.LISTADO_INSPECCIONES)}
                    ${this.renderStat("alertas", "triangle-exclamation", "wa-warning", this.colmenasEnAlerta(),
            "En alerta", "última inspección no buena", ROUTES.LISTADO_COLMENAS)}
                </div>

                <div class="wa-cluster wa-gap-s">
                    <wa-button data-testid="inicio-nueva-inspeccion" variant="brand" appearance="accent" size="large"
                               @click=${() => this.ir(ROUTES.INSPECCION)}>
                        <wa-icon slot="start" name="clipboard-check"></wa-icon>
                        Nueva inspección
                    </wa-button>
                    <wa-button data-testid="inicio-nuevo-apiario" variant="neutral" appearance="outlined" size="large"
                               @click=${() => this.ir(ROUTES.APIARIO)}>
                        <wa-icon slot="start" name="circle-plus"></wa-icon>
                        Nuevo apiario
                    </wa-button>
                    <wa-button data-testid="inicio-nueva-colmena" variant="neutral" appearance="outlined" size="large"
                               @click=${() => this.ir(ROUTES.COLMENA)}>
                        <wa-icon slot="start" name="circle-plus"></wa-icon>
                        Nueva colmena
                    </wa-button>
                </div>

                <wa-card class="zi-card-compact">
                    <h3 slot="header" class="wa-heading-m">Últimas actividades</h3>
                    ${actividades.length === 0
            ? html`<p class="wa-text-center wa-color-text-quiet zi-empty-msg" data-testid="inicio-sin-actividad">
                                Todavía no hay actividad. Registrá tu primera inspección.
                            </p>`
            : html`<ul class="wa-list-plain">
                ${actividades.map((a, index) => html`
                    ${index > 0 ? html`<li aria-hidden="true"><wa-divider style="--spacing: 0;"></wa-divider></li>` : nothing}
                    ${this.renderActividad(a)}
                `)}
              </ul>`}
                </wa-card>

                <en-construccion banner titulo="Producción, tareas y reportes" icono="chart-column"></en-construccion>
            </section>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "inicio-view": InicioView;
    }
}