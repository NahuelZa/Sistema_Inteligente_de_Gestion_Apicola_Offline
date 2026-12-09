import { LitElement, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { ROUTES } from "../../constants";
import { dispatchNavigate } from "../../utils";

interface NavItem {
    id: string;
    label: string;
    icon: string;
    route: string;
    /** Decide si este ítem figura como activo para la ruta actual. */
    matches: (path: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
    { id: "inicio", label: "Inicio", icon: "house", route: ROUTES.HOME,
        matches: (p) => p === "/" },
    { id: "apiarios", label: "Apiarios", icon: "cubes-stacked", route: ROUTES.LISTADO_APIARIOS,
        matches: (p) => p.startsWith("/apiario") || p === "/listado" },
    { id: "colmenas", label: "Colmenas", icon: "cube", route: ROUTES.LISTADO_COLMENAS,
        matches: (p) => p.startsWith("/colmena") || p.startsWith("/traslado") },
    { id: "inspecciones", label: "Inspecciones", icon: "clipboard-check", route: ROUTES.LISTADO_INSPECCIONES,
        matches: (p) => p.startsWith("/inspeccion") },
    { id: "mas", label: "Más", icon: "ellipsis", route: ROUTES.MAS,
        matches: (p) => p.startsWith("/mas") },
];


@customElement("app-nav")
export class AppNav extends LitElement {
    @property({ type: String }) path: string = "/";

    override createRenderRoot() {
        return this;
    }

    private ir(route: string): void {
        dispatchNavigate(this, route);
    }

    override render() {
        return html`
      <nav class="zi-nav" aria-label="Navegación principal" data-testid="app-nav">
        <div class="zi-nav__brand wa-cluster wa-gap-s">
          <span class="zi-nav__brand-logo">🐝</span>
          <div>
            <strong>Ziumeñ</strong>
            <small class="wa-caption-xs zi-nav__tagline">Tu apiario, siempre en control</small>
          </div>
        </div>
        <ul class="wa-list-plain zi-nav__list">
          ${NAV_ITEMS.map((item) => {
            const activo = item.matches(this.path);
            return html`
              <li>
                <button
                  type="button"
                  class="zi-nav__item"
                  data-testid="nav-${item.id}"
                  aria-current=${activo ? "page" : "false"}
                  @click=${() => this.ir(item.route)}
                >
                  <wa-icon name=${item.icon}></wa-icon>
                  <span class="wa-text-truncate">${item.label}</span>
                </button>
              </li>
            `;
        })}
        </ul>
      </nav>
    `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "app-nav": AppNav;
    }
}