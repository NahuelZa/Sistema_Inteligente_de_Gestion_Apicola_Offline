import {LitElement, html} from "lit";
import {customElement, property} from "lit/decorators.js";
import {VIEWS, type ViewType} from "../../constants";
import "../listado/components/apiarios-listado";
import "../listado/components/colmenas-listado";
import "../listado/components/inspecciones-listado";

/**
 * Contenedor de los listados principales. Según la vista activa,
 * muestra Apiarios, Colmenas o Inspecciones. La navegación entre ellos
 * la hace el menú principal (app-nav).
 */
@customElement("home-view")
export class HomeView extends LitElement {

    @property({type: String, attribute: "current-view"})
    private currentView: ViewType = VIEWS.LISTADO_APIARIOS;

    override createRenderRoot() {
        return this;
    }

    override render() {
        switch (this.currentView) {
            case VIEWS.LISTADO_COLMENAS:
                return html`<colmenas-listado></colmenas-listado>`;
            case VIEWS.LISTADO_INSPECCIONES:
                return html`<inspecciones-listado></inspecciones-listado>`;
            default:
                return html`<apiarios-listado></apiarios-listado>`;
        }
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "home-view": HomeView;
    }
}