import { LitElement, html, nothing } from "lit";
import { customElement } from "lit/decorators.js";
import { SyncController } from "../../controllers";
import { authService, syncListener } from "../../services";
import { dispatchToast } from "../../utils";

/**
 * Componente de estado de sincronización y conectividad para BeeKeep.
 * Muestra el estado de conexión (Online / Sin conexión), si está actualizado o tiene cambios pendientes,
 * la última fecha de sincronización y permite forzar la sincronización manual.
 */
@customElement("sync-indicator")
export class SyncIndicator extends LitElement {
  private syncCtrl = new SyncController(this, authService, syncListener);

  override createRenderRoot() {
    return this;
  }

  private async handleManualSync() {
    const res = await this.syncCtrl.sync();
    dispatchToast(this, res.message, {
      variant: res.success ? "success" : "warning",
      icon: res.success ? "circle-check" : "triangle-exclamation",
    });
  }

  private isPreCampoWarningNeeded(): boolean {
    if (!this.syncCtrl.isOnline) return false;
    if (this.syncCtrl.isFirstSyncPending || !this.syncCtrl.lastSyncTime) return true;

    // Advertencia si la última sincronización tiene más de 12 horas
    const twelveHoursInMs = 12 * 60 * 60 * 1000;
    const msSinceLastSync = Date.now() - this.syncCtrl.lastSyncTime.getTime();
    return msSinceLastSync > twelveHoursInMs;
  }

  private getTriggerConfig(): {
    variant: "danger" | "brand" | "warning" | "success";
    appearance: "accent" | "filled-outlined";
    icon: string;
    label: string;
    spinning?: boolean;
  } {
    if (!this.syncCtrl.isOnline) {
      return { variant: "danger", appearance: "accent", icon: "wifi-slash", label: "Sin conexión" };
    }
    if (this.syncCtrl.isSyncing) {
      return { variant: "brand", appearance: "accent", icon: "arrow-rotate-right", label: "Sincronizando...", spinning: true };
    }
    if (this.syncCtrl.hasPendingWrites) {
      return { variant: "warning", appearance: "accent", icon: "clock", label: "Pendiente" };
    }
    if (this.syncCtrl.isFirstSyncPending || !this.syncCtrl.lastSyncTime) {
      return { variant: "warning", appearance: "filled-outlined", icon: "cloud-slash", label: "Sin sincronizar" };
    }
    if (this.isPreCampoWarningNeeded()) {
      return { variant: "warning", appearance: "filled-outlined", icon: "triangle-exclamation", label: "Sincronizar" };
    }
    return { variant: "success", appearance: "filled-outlined", icon: "circle-check", label: "Actualizado" };
  }

  private renderStatusBadge() {
    if (!this.syncCtrl.isOnline) {
      return html`
        <wa-badge id="sync-status" class="wa-size-xs" variant="danger" appearance="accent">
          <wa-icon slot="start" name="wifi-slash"></wa-icon>
          Sin conexión - Operando en modo local
        </wa-badge>
      `;
    }

    if (this.syncCtrl.isSyncing) {
      return html`
        <wa-badge id="sync-status" class="wa-size-xs" variant="brand" appearance="accent">
          <wa-icon slot="start" name="arrow-rotate-right" animation="spin"></wa-icon>
          Sincronizando...
        </wa-badge>
      `;
    }

    if (this.syncCtrl.hasPendingWrites) {
      return html`
        <wa-badge id="sync-status" class="wa-size-xs" variant="warning" appearance="accent">
          <wa-icon slot="start" name="clock"></wa-icon>
          Cambios pendientes
        </wa-badge>
      `;
    }

    if (this.syncCtrl.isFirstSyncPending || !this.syncCtrl.lastSyncTime) {
      return html`
        <wa-badge id="sync-status" class="wa-size-xs" variant="neutral" appearance="accent">
          <wa-icon slot="start" name="cloud-slash"></wa-icon>
          Nunca sincronizado
        </wa-badge>
      `;
    }

    return html`
      <wa-badge id="sync-status" class="wa-size-xs" variant="success" appearance="accent">
        <wa-icon slot="start" name="circle-check"></wa-icon>
        Actualizado
      </wa-badge>
    `;
  }

  private renderPendingBadge() {
    if (this.syncCtrl.isFirstSyncPending || !this.syncCtrl.lastSyncTime) {
      return html`
        <wa-badge
          id="sync-never-badge"
          class="wa-size-xs"
          variant="warning"
          appearance="outlined"
        >
          <wa-icon slot="start" name="triangle-exclamation"></wa-icon>
          Nunca sincronizado
        </wa-badge>
        <span class="wa-caption-xs">
          Sin sincronizaciones previas en este dispositivo
        </span>
      `;
    }

    const hasPending = this.syncCtrl.hasPendingWrites;
    const id = hasPending ? "sync-pending-badge" : "sync-synced-badge";
    const variant = hasPending ? "warning" : "neutral";
    const appearance = hasPending ? "filled" : "outlined";
    const iconName = hasPending ? "clock" : "circle-check";

    return html`
      <wa-badge
        id=${id}
        class="wa-size-xs"
        variant=${variant}
        appearance=${appearance}
      >
        <wa-icon slot="start" name=${iconName}></wa-icon>
        <wa-relative-time
          date=${this.syncCtrl.lastSyncTime.toISOString()}
          sync
        ></wa-relative-time>
      </wa-badge>
    `;
  }

  override render() {
    const trigger = this.getTriggerConfig();

    return html`
      <wa-button
        id="sync-popover-trigger"
        data-testid="sync-popover-trigger"
        type="button"
        size="xs"
        variant=${trigger.variant}
        appearance=${trigger.appearance}
        with-caret
      >
        <wa-icon
          slot="start"
          name=${trigger.icon}
          animation=${trigger.spinning ? "spin" : nothing}
        ></wa-icon>
        ${trigger.label}
      </wa-button>

      <wa-popover
        id="sync-popover"
        data-testid="sync-popover"
        for="sync-popover-trigger"
        placement="bottom-end"
      >
        <div id="sync-indicator-widget" class="wa-stack wa-gap-s">
          <div class="wa-stack wa-gap-2xs wa-align-items-start">
            <span class="wa-heading-xs">Estado de sincronización</span>
            ${this.renderStatusBadge()}
          </div>

          <div class="wa-stack wa-gap-2xs wa-align-items-start">
            <span class="wa-caption-xs">Última sincronización</span>
            ${this.renderPendingBadge()}
          </div>

          ${this.isPreCampoWarningNeeded()
            ? html`
                <wa-callout id="sync-precampo-warning" variant="warning" size="xs">
                  <wa-icon slot="icon" name="triangle-exclamation"></wa-icon>
                  Sincronice antes de salir al campo.
                </wa-callout>
              `
            : nothing}

          <wa-divider></wa-divider>

          <div class="wa-cluster">
            <wa-button
              id="btn-sync-manual"
              type="button"
              size="xs"
              variant="neutral"
              appearance="outlined"
              style="--wa-form-control-height: var(--wa-space-l); --wa-form-control-padding-inline: var(--wa-space-xs);"
              ?loading=${this.syncCtrl.isSyncing}
              @click=${this.handleManualSync}
            >
              <wa-icon slot="start" name="arrow-rotate-right"></wa-icon>
              Sincronizar
            </wa-button>
          </div>
        </div>
      </wa-popover>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "sync-indicator": SyncIndicator;
  }
}
