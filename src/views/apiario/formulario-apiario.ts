import { LitElement, html } from "lit";
import { FeedbackController } from "../../controllers";
import { customElement, state } from "lit/decorators.js";
import { apiarioService, authService } from "../../services";
import {type Apiario, EstadoModelo} from "../../models";
import { ROUTES } from "../../constants";
import { dispatchNavigate, guardarConSoporteOffline } from "../../utils";
type FormValueElement = HTMLElement & {
  value: string;
};

/**
 * Vista de Alta de Apiario
 */
@customElement("formulario-apiario")
export class FormularioApiario extends LitElement {
  @state() private loading = false;
  private feedback = new FeedbackController(this);

  override createRenderRoot() {
    return this;
  }

  private async handleSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;

    const nombreInput =
      form.querySelector<FormValueElement>("#apiario-nombre")!;

    const ubicacionInput =
      form.querySelector<FormValueElement>("#apiario-ubicacion")!;

    const descTextarea =
      form.querySelector<FormValueElement>("#apiario-descripcion")!;

    const nombre = nombreInput.value.trim();
    const ubicacion = ubicacionInput.value.trim();
    const notas = descTextarea.value.trim();


    const userId = authService.getCurrentUserId()!;
    const nuevoApiario: Apiario = {
      userId,
      nombre,
      ubicacion,
      notas,
      estado: EstadoModelo.ACTIVO,
      createdAtLocal: new Date().toISOString(),
    };

    try {
      this.loading = true;
      const resultado = await guardarConSoporteOffline(
          () => apiarioService.create(nuevoApiario)
      );

      if (resultado === "sincronizado") {
        this.feedback.show(`¡Apiario "${nombre}" guardado y sincronizado con éxito!`, "success");
      } else {
        this.feedback.show("Guardado localmente en el dispositivo. Pendiente de sincronización al recuperar señal.", "warning");
      }

      nombreInput.value = "";
      ubicacionInput.value = "";
      descTextarea.value = "";
    } catch (error) {
      console.error("Error al guardar apiario:", error);
      this.feedback.show("No se pudo guardar el apiario. Revisá los datos e intentá de nuevo.", "danger");
    } finally {
      this.loading = false;
    }
  }

  private navigateToListado(): void {
    dispatchNavigate(this, ROUTES.LISTADO_APIARIOS);
  }

  override render() {
    return html`
      <form id="form-nuevo-apiario" data-testid="form-nuevo-apiario" class="zi-form" @submit=${this.handleSubmit}>
        <wa-card class="zi-form-card">
          <h2 slot="header" class="zi-form__section">Datos del apiario</h2>
          <div class="zi-form">
            <div class="form-group">
              <wa-input
                id="apiario-nombre"
                data-testid="apiario-nombre"
                name="nombre"
                placeholder="Nombre del apiario"
                required
                with-clear
                size="medium"
              >
                <span slot="label" class="field-label">
                  Nombre del apiario
                </span>
              </wa-input>
            </div>

            <div class="form-group">
              <wa-input
                id="apiario-ubicacion"
                data-testid="apiario-ubicacion"
                name="ubicacion"
                label="Ubicación"
                placeholder="Ubicación o referencia"
                with-clear
                size="medium"
                required
              >
              </wa-input>
            </div>

            <div class="form-group">
              <wa-textarea
                id="apiario-descripcion"
                data-testid="apiario-descripcion"
                name="notas"
                label="Descripción / Notas"
                placeholder="Descripción o notas del terreno..."
                rows="3"
                size="medium"
              >
              </wa-textarea>
            </div>

            <div id="apiario-feedback" data-testid="apiario-feedback" class="feedback-container" aria-live="polite">
              ${this.feedback.render()}
            </div>

            <div class="zi-form__actions">
              <wa-button
                id="apiario-submit-btn"
                data-testid="apiario-submit-btn"
                type="submit"
                variant="brand"
                appearance="accent"
                class="zi-btn-block"
                ?loading=${this.loading}
              >
                <wa-icon slot="start" name="circle-plus"></wa-icon>
                Guardar
              </wa-button>
              <wa-button
                id="apiario-cancel-btn"
                data-testid="apiario-cancel-btn"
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
    "formulario-apiario": FormularioApiario;
  }
}
