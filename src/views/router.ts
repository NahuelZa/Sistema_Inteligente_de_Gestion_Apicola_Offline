import {html, LitElement, nothing} from "lit";
import {Router} from "@lit-labs/router";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/page/page.js";
import {ROUTES, VIEWS, SECCIONES_PROXIMAMENTE, type ViewType} from "../constants";
import {NAVIGATE_EVENT, type NavigateDetail} from "../utils";
import {apiarioService, colmenaService, authService} from "../services";
import {FirestoreController} from "../controllers";
import "./apiario/formulario-apiario";
import "./colmena/formulario-colmena";
import "./colmena/formulario-traslado";
import "./inspeccion/formulario-inspeccion";
import "./login/login-view";
import "./components/sync-indicator";
import "./components/pwa-install-button";
import "./components/en-construccion.ts";
import "./components/app-nav";
import "./components/app-toast";
import "./inicio/inicio-view";
import "./mas/mas-view";
import "./listado/components/apiarios-listado";
import "./listado/components/colmenas-listado";
import "./listado/components/inspecciones-listado";
import {customElement} from "lit/decorators.js";
import type {ModeloBase} from "../models";


export type {ViewType};

/**
 * Enrutador principal de la aplicación BeeKeep.
 */
@customElement("app-router")
export class AppRouter extends LitElement {
    static override properties = {
        currentView: {type: String},
        currentPath: {type: String},
        listo: {type: Boolean}
    };

    private currentView: ViewType;
    private currentPath: string;
    private listo: boolean;
    private apiariosController = new FirestoreController(this, apiarioService);
    private colmenasController = new FirestoreController(this, colmenaService);

    constructor() {
        super();
        this.currentView = VIEWS.LISTADO_APIARIOS;
        this.currentPath = window.location.pathname;
        this.listo = false;
    }

    private router = new Router(this, [
        {
            path: ROUTES.LOGIN,
            render: () => html`
                <login-view></login-view>`,
            enter: () => this.setView(VIEWS.LOGIN),
        },
        {
            path: ROUTES.HOME,
            render: () => html`
                <inicio-view
                        .apiarios=${this.apiariosController.value}
                        .colmenas=${this.colmenasController.value}
                ></inicio-view>`,
            enter: () => this.requireAuthAndSetView(VIEWS.INICIO),
        },
        {
            path: ROUTES.APIARIO,
            render: () => html`
                <formulario-apiario></formulario-apiario>`,
            enter: () => this.requireAuth(() => this.setView(VIEWS.APIARIO)),
        },
        {
            path: ROUTES.COLMENA,
            render: () =>
                html`
                    <formulario-colmena
                            .apiarios=${this.apiariosActivos()}
                    ></formulario-colmena>`,
            enter: () => {
                return this.requireAuthAndSetView(VIEWS.COLMENA);
            },
        },
        {
            path: `${ROUTES.COLMENA}/:apiarioId`,
            render: ({apiarioId}) =>
                html`
                    <formulario-colmena
                            .apiarios=${this.apiariosActivos()}
                            apiario-id="${apiarioId ?? ""}"
                    ></formulario-colmena>`,
            enter: () => {
                return this.requireAuthAndSetView(VIEWS.COLMENA);
            },
        },
        {
            path: ROUTES.INSPECCION,
            render: () =>
                html`
                    <formulario-inspeccion
                            .colmenas=${this.colmenasController.value}
                            .apiarios=${this.apiariosActivos()}
                    ></formulario-inspeccion>`,
            enter: () => {
                return this.requireAuthAndSetView(VIEWS.INSPECCION);
            },
        },
        {
            path: ROUTES.LISTADO_APIARIOS,
            render: () => html`
                <apiarios-listado></apiarios-listado>`,
            enter: () => this.requireAuthAndSetView(VIEWS.LISTADO_APIARIOS),
        },
        {
            path: ROUTES.LISTADO_COLMENAS,
            render: () => html`
                <colmenas-listado></colmenas-listado>`,
            enter: () => this.requireAuthAndSetView(VIEWS.LISTADO_COLMENAS),
        },
        {
            path: `${ROUTES.LISTADO_COLMENAS}/:apiarioId`,
            render: ({apiarioId}) => html`
                <colmenas-listado apiario-id="${apiarioId ?? ""}"></colmenas-listado>`,
            enter: () => this.requireAuthAndSetView(VIEWS.LISTADO_COLMENAS),
        },
        {
            path: ROUTES.LISTADO_INSPECCIONES,
            render: () => html`
                <inspecciones-listado></inspecciones-listado>`,
            enter: () => this.requireAuthAndSetView(VIEWS.LISTADO_INSPECCIONES),
        },
        {
            path: ROUTES.LISTADO,
            render: () => html`
                <apiarios-listado></apiarios-listado>`,
            enter: () => this.requireAuth(() => this.setView(VIEWS.LISTADO_APIARIOS)),
        },
        {
            path: ROUTES.MAS,
            render: () => html`
                <mas-view></mas-view>`,
            enter: () => this.requireAuthAndSetView(VIEWS.MAS),
        },
        ...SECCIONES_PROXIMAMENTE.map((s) => ({
            path: s.ruta,
            render: () => html`
                <en-construccion
                        titulo=${s.titulo}
                        descripcion=${s.descripcion}
                        icono=${s.icono}
                        ruta-volver=${ROUTES.MAS}
                ></en-construccion>`,
            enter: () => this.requireAuth(() => this.setView(VIEWS.PROXIMAMENTE)),
        })),
        {
            path: `${ROUTES.TRASLADO}/:id`,
            render: ({id}) =>
                html`
                    <formulario-traslado
                            .colmenas=${this.colmenasController.value}
                            .apiarios=${this.apiariosActivos()}
                            colmena-id="${id}"
                    ></formulario-traslado>`,
            enter: () =>
                this.requireAuthAndSetView(VIEWS.TRASLADO)
            ,
        },
        {
            path: ROUTES.OTRO,
            render: () => nothing,
            enter: async () => {
                // replaceState evita que "Atrás" vuelva a la URL inexistente (bucle).
                window.history.replaceState({}, "", ROUTES.HOME);
                await this.navigate(ROUTES.HOME);
                return false;
            },
        },
    ]);

    private requireAuthAndSetView(view: ViewType) {
        return this.requireAuth(() => {
            this.recargarListas();
            return this.setView(view);
        });
    }
    /**
     * Refresca apiarios y colmenas. Si una carga falla, el controlador ya guarda
     * el error en su estado; acá solo evitamos un rechazo sin capturar.
     */
    private recargarListas(): void {
        this.apiariosController.loadDocuments()
            .catch((error) => console.error("Error al recargar apiarios:", error));
        this.colmenasController.loadDocuments()
            .catch((error) => console.error("Error al recargar colmenas:", error));
    }


    override createRenderRoot() {
        return this;
    }

    override connectedCallback() {
        super.connectedCallback();
        this.addEventListener(NAVIGATE_EVENT, this.handleNavigateEvent as EventListener);
    }

    override disconnectedCallback() {
        super.disconnectedCallback();
        this.removeEventListener(NAVIGATE_EVENT, this.handleNavigateEvent as EventListener);
    }

    private handleNavigateEvent = (e: CustomEvent<NavigateDetail>) => {
        e.stopPropagation();
        if (e.detail?.path) {
            void this.navigate(e.detail.path);
        }
    };

    /**
     * Route guard that redirects to login if the user is not authenticated.
     * Returns `false` to reject the route match when unauthenticated.
     */
    private async requireAuth(onSuccess: () => boolean) {
        const isAuthenticated = await authService.isAuthenticated();
        if (!isAuthenticated) {
            void this.navigate(ROUTES.LOGIN);
            return false;
        }
        return onSuccess();
    }

    private setView(view: ViewType): boolean {
        this.currentView = view;
        this.currentPath = window.location.pathname;
        this.listo = true;
        return true;
    }

    public async navigate(pathOrView: string): Promise<void> {
        let target = pathOrView.trim();
        if (!target.startsWith("/")) {
            target = `/${target}`;
        }
        if (window.location.pathname !== target) {
            window.history.pushState({}, "", target);
        }
        await this.router.goto(target);
    }

    override render() {
        const conNav = this.listo && this.currentView !== VIEWS.LOGIN;

        return html`
            ${conNav
                ? html`
                    <wa-page mobile-breakpoint="900" disable-navigation-toggle>
                        ${this.renderChrome()}
                        ${this.renderHeader()}
                        <main class="wa-stack">
                            ${this.router.outlet()}
                        </main>
                    </wa-page>`
                : html`
                    <main class="wa-stack">
                        ${this.router.outlet()}
                    </main>`}
            <app-toast placement="bottom-end"></app-toast>
        `;
    }

    private renderChrome() {
        return html`<app-nav slot="menu" .path=${this.currentPath}></app-nav>`;
    }

    private renderHeader() {
        return html`
        <header slot="main-header" class="view-header">
            <div class="wa-split wa-gap-s">
                <h1 class="wa-cluster wa-gap-xs wa-heading-xl" id="${this.currentView}-view-title">
                    <span aria-hidden="true">🐝</span>
                    <span>${this.getViewTitle()}</span>
                </h1>
                ${this.loggedInOnly()}
            </div>
        </header>
    `;
    }

    private loggedInOnly() {
        return html`
            <div id="header-sync-container" class="wa-cluster wa-gap-s">
                <sync-indicator></sync-indicator>
                <pwa-install-button></pwa-install-button>
                <wa-button
                        data-testid="logout-btn"
                        variant="neutral"
                        appearance="accent"
                        size="xs"
                        @click=${() => this.handleLogout()}
                >
                    <wa-icon slot="start" name="arrow-right-from-bracket"></wa-icon>
                    Cerrar sesión
                </wa-button>
            </div>
        `;
    }


    private getViewTitle() {
        switch (this.currentView) {
            case VIEWS.LOGIN:
                return "Iniciar sesión";
            case VIEWS.APIARIO:
                return "Nuevo apiario";
            case VIEWS.COLMENA:
                return "Nueva colmena";
            case VIEWS.INSPECCION:
                return "Nueva inspección";
            case VIEWS.TRASLADO:
                return "Trasladar colmena";
            case VIEWS.LISTADO_COLMENAS:
                return "Colmenas";
            case VIEWS.LISTADO_INSPECCIONES:
                return "Inspecciones de Campo";
            case VIEWS.LISTADO_APIARIOS:
                return "Apiarios";
            case VIEWS.MAS:
                return "Más";
            case VIEWS.INICIO:
                return "Inicio";
            case VIEWS.PROXIMAMENTE:
                return SECCIONES_PROXIMAMENTE.find((s) => s.ruta === this.currentPath)?.titulo ?? "Próximamente";
            default:
                return "Apiarios";
        }
    }

    private async handleLogout() {
        try {
            await authService.logout();
        } catch (error) {
            console.error("Error al cerrar sesión:", error);
        }
        void this.navigate(ROUTES.LOGIN);
    }

    // TO-DO: mover a otro lugar
    private apiariosActivos(): ModeloBase[] {
        return this.apiariosController.value.filter(
            each => each.esActivo()
        );
    }
}


declare global {
    interface HTMLElementTagNameMap {
        "app-router": AppRouter;
    }
}

/**
 * Gestor simplificado para sincronización con navegación externa.
 */
export class ViewRouter {
    public readonly appRouter: AppRouter;

    constructor(container: HTMLElement) {
        this.appRouter = document.createElement("app-router");
        container.replaceChildren(this.appRouter);
        window.addEventListener("popstate", () => this.syncFromUrl());
        window.addEventListener("hashchange", () => this.syncFromUrl());
    }

    public async navigate(view: string): Promise<void> {
        await this.appRouter.navigate(view);
    }

    public init(): void {
        this.syncFromUrl();
    }

    private syncFromUrl(): void {
        const path = window.location.pathname;
        void this.navigate(path);
    }
}
