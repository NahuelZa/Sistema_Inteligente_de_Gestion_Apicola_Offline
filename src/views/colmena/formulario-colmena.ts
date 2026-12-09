import {html, LitElement} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import {FeedbackController} from "../../controllers";
import type {DocumentWithId} from "../../services";
import {authService, colmenaService} from "../../services";
import {type Apiario, type Colmena, EstadoModelo} from "../../models";
import {ROUTES} from "../../constants";
import { dispatchNavigate, getTodayDateString, guardarConSoporteOffline } from "../../utils";

/**
 * Vista de Alta de Colmena
 */
@customElement("formulario-colmena")
export class FormularioColmena extends LitElement {
  @property({ type: Array }) apiarios: DocumentWithId<Apiario>[] = [];
  @property({ type: String, attribute: "apiario-id" }) apiarioId = "";
  @state() private loading = false;

  private feedback = new FeedbackController(this);

  override createRenderRoot() {
    return this;
  }

  private get today(): string {
    return getTodayDateString();
  }

  private async handleSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;

    const apiarioSelect = form.querySelector<any>("#colmena-apiario")!;
    const numeroInput = form.querySelector<any>("#colmena-numero")!;
    const fechaInput = form.querySelector<any>("#colmena-fecha")!;
    const notasTextarea = form.querySelector<any>("#colmena-notas")!;

    const apiarioId = apiarioSelect.value.trim();
    const numeroColmena = numeroInput.value.trim();
    const fechaAlta = fechaInput.value.trim();
    const notas = notasTextarea.value.trim();

    const selectedApiario = this.apiarios?.find((apiario) => apiario.id === apiarioId);
    const apiarioNombre = selectedApiario?.nombre ?? "Apiario desconocido";

    const userId = authService.getCurrentUserId()!;
    const nuevaColmena: Colmena = {
      userId,
      apiarioId,
      numeroColmena,
      fechaAlta,
      estado: EstadoModelo.ACTIVO,
      notas,
      createdAtLocal: new Date().toISOString(),
    };

    try {
      this.loading = true;

      const resultado = await guardarConSoporteOffline(
          () => colmenaService.create(nuevaColmena)
      );

      if (resultado === "sincronizado") {
        this.feedback.show(`¡Colmena "${numeroColmena}" guardada y sincronizada con éxito en ${apiarioNombre}!`, "success");
      } else {
        this.feedback.show("Guardado localmente en el dispositivo. Pendiente de sincronización al recuperar señal.", "warning");
      }

      apiarioSelect.value = this.apiarioId;
      numeroInput.value = "";
      fechaInput.value = this.today;
      notasTextarea.value = "";
    } catch (error) {
      console.error("Error al guardar colmena:", error);
      this.feedback.show("No se pudo guardar la colmena. Revisá los datos e intentá de nuevo.", "danger");
    } finally {
      this.loading = false;
    }
  }

  private navigateToListado(): void {
    dispatchNavigate(
      this,
      this.apiarioId ? `${ROUTES.LISTADO_COLMENAS}/${this.apiarioId}` : ROUTES.LISTADO_COLMENAS
    );
  }

  override render() {
    return html`
      <form id="form-nueva-colmena" data-testid="form-nueva-colmena" class="zi-form" @submit=${this.handleSubmit}>
        <wa-card class="zi-form-card">
          <h2 slot="header" class="zi-form__section">Datos generales</h2>
          <div class="zi-form">
            <div class="form-group">
              <wa-select id="colmena-apiario" data-testid="colmena-apiario" name="apiarioId" placeholder="Seleccione un apiario" required with-clear size="medium">
                <span slot="label" class="field-label">Apiario</span>
                ${this.apiarios.map(
                  (a) => html`<wa-option value=${a.id} ?selected=${a.id === this.apiarioId}>${a.nombre}</wa-option>`
                )}
              </wa-select>
            </div>

            <div class="form-group">
              <wa-input id="colmena-numero" data-testid="colmena-numero" name="numeroColmena" placeholder="Ej: COL-014" required with-clear size="medium">
                <span slot="label" class="field-label">Número de colmena</span>
              </wa-input>
            </div>

            <div class="form-group">
              <wa-input id="colmena-fecha" data-testid="colmena-fecha" name="fechaAlta" type="date" label="Fecha de alta" value=${this.today} size="medium" required></wa-input>
            </div>

            <div class="form-group">
              <wa-textarea id="colmena-notas" data-testid="colmena-notas" name="notas" label="Notas" placeholder="Escribí o dictá la observación..." rows="3" size="medium"></wa-textarea>
            </div>

            <div id="colmena-feedback" data-testid="colmena-feedback" class="feedback-container" aria-live="polite">
              ${this.feedback.render()}
            </div>

            <div class="zi-form__actions">
              <wa-button id="colmena-submit-btn" data-testid="colmena-submit-btn" type="submit" variant="brand" appearance="accent" class="zi-btn-block" ?loading=${this.loading}>
                <wa-icon slot="start" name="circle-check"></wa-icon>
                Guardar
              </wa-button>
              <wa-button
                id="colmena-cancel-btn"
                data-testid="colmena-cancel-btn"
                type="button"
                variant="neutral"
                appearance="outlined"
                @click=${() => this.navigateToListado()}
                class="zi-btn-block"
              >
                Volver
              </wa-button>
            </div>
          </div>
        </wa-card>
      </form>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "formulario-colmena": FormularioColmena;
  }
}
