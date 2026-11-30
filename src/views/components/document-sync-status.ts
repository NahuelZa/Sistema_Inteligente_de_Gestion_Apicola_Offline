import {LitElement, html, nothing} from "lit";
import {customElement, property} from "lit/decorators.js";

/**
 * Componente de estado de sincronización y conectividad para un documento específico.
 */
@customElement("document-sync-status")
export class DocumentSyncStatus extends LitElement {
    @property({type: Object}) documento?: {estaSincronizado?: boolean};

    override render() {
        if (!this.documento || this.documento.estaSincronizado !== false) {
            return nothing;
        }

        return html`
            <wa-badge variant="neutral" appearance="accent">
                No sincronizado
            </wa-badge>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "document-sync-status": DocumentSyncStatus;
    }
}
