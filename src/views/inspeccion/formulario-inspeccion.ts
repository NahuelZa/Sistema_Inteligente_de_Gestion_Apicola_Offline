import { customElement, property, state } from "lit/decorators.js";
import { FeedbackController } from "../../controllers";
import { inspeccionService, authService } from "../../services";
import type { Apiario, Colmena, Inspeccion,  } from "../../models";
import type { DocumentWithId } from "../../services";
import { ROUTES } from "../../constants";
import { dispatchNavigate, getTodayDateString, guardarConSoporteOffline } from "../../utils";
import { LitElement, html, nothing } from "lit";
/**
 * Datos extraídos del formulario de inspección.
 */
interface InspeccionFormData {
  colmenaId: string;
  fecha: string;
  poblacion: "baja" | "media" | "alta";
  reinaVista: boolean;
  tienePostura: boolean;
  estadoSanitario: "bueno" | "alerta" | "enferma";
  enfermedadesDetectadas: string;
  notas: string;
}

/**
 * Vista de Registro de Inspección de Colmena en Campo.
 * Diseñada para máxima ergonomía táctil en condiciones offline.
 */
@customElement("formulario-inspeccion")
export class FormularioInspeccion extends LitElement {
  @property({ type: Array }) colmenas: DocumentWithId<Colmena>[] = [];
  @property({ type: Array }) apiarios: DocumentWithId<Apiario>[] = [];
  @state() private loading = false;
  @state() private colmenaId = "";
  @state() private noEvaluado = false;
  @state() private proximamente: { titulo: string; icono: string } | null = null;

  private feedback = new FeedbackController(this);

  override createRenderRoot() {
    return this;
  }

  private get today(): string {
    return getTodayDateString();
  }

  private getApiarioName(apiarioId: string): string {
    const apiario = this.apiarios?.find((a) => a.id === apiarioId);
    return apiario ? apiario.nombre : 'Sin apiario';
  }
  private get colmenaSeleccionada() {
    return this.colmenas?.find((c) => c.id === this.colmenaId);
  }

  private handleColmenaChange(e: Event): void {
    this.colmenaId = (e.target as any).value ?? "";
  }

  private limpiarColmena(): void {
    this.colmenaId = "";
    const select = this.querySelector<any>("#inspeccion-colmena");
    if (select) {
      select.value = "";
    }
  }

  private irASalud(): void {
    this.querySelector("#inspeccion-seccion-salud")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  private moverColmena(): void {
    if (!this.colmenaId) {
      this.feedback.show("Elegí primero la colmena que querés mover.", "warning");
      return;
    }
    dispatchNavigate(this, `${ROUTES.TRASLADO}/${this.colmenaId}`);
  }

  private mostrarProximamente(titulo: string, icono: string): void {
    this.proximamente = { titulo, icono };
  }


  private async handleSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;

    try {
      this.loading = true;
      const datos = this.extraerDatosFormulario(form);
      const inspeccion = this.construirInspeccion(datos);

      const resultado = await guardarConSoporteOffline(
          () => inspeccionService.create(inspeccion)
      );

      const colmenaNumero =
          this.colmenas?.find((c) => c.id === datos.colmenaId)?.numeroColmena ?? "Desconocida";

      if (resultado === "sincronizado") {
        this.feedback.show(`¡Inspección para la colmena "${colmenaNumero}" registrada y sincronizada con éxito!`, "success");
      } else {
        this.feedback.show("Guardado localmente en el dispositivo. Pendiente de sincronización al recuperar señal.", "warning");
      }

      this.resetearFormulario(form);
    } catch (error) {
      console.error("Error al guardar inspección:", error);
      this.feedback.show("No se pudo guardar la inspección. Revisá los datos e intentá de nuevo.", "danger");
    } finally {
      this.loading = false;
    }
  }

  private extraerDatosFormulario(form: HTMLFormElement): InspeccionFormData {
    const getValorTrim = (selector: string) => (form.querySelector<any>(selector)?.value ?? "").trim();
    const getCheckbox = (selector: string) => !!form.querySelector<any>(selector)?.checked;

    return {
      colmenaId: getValorTrim("#inspeccion-colmena"),
      fecha: getValorTrim("#inspeccion-fecha"),
      poblacion: getValorTrim("#inspeccion-poblacion") as "baja" | "media" | "alta",
      reinaVista: getCheckbox("#inspeccion-reina"),
      tienePostura: getCheckbox("#inspeccion-postura"),
      estadoSanitario: getValorTrim("#inspeccion-sanidad") as "bueno" | "alerta" | "enferma",
      enfermedadesDetectadas: getCheckbox("#inspeccion-no-evaluado")
          ? "No evaluado"
          : (getValorTrim("#inspeccion-enfermedades") || "Ninguna detectada"),
      notas: getValorTrim("#inspeccion-notas"),

    };
  }

  private construirInspeccion(datos: InspeccionFormData): Inspeccion {
    const selectedColmena = this.colmenas?.find((c) => c.id === datos.colmenaId);
    const userId = authService.getCurrentUserId()!;

    return {
      userId,
      colmenaId: datos.colmenaId,
      apiarioId: selectedColmena?.apiarioId ?? "",
      fecha: datos.fecha,
      poblacion: datos.poblacion,
      reinaVista: datos.reinaVista,
      tienePostura: datos.tienePostura,
      estadoSanitario: datos.estadoSanitario,
      enfermedadesDetectadas: datos.enfermedadesDetectadas,
      notas: datos.notas,
      createdAtLocal: new Date().toISOString(),
    };
  }

  private resetearFormulario(form: HTMLFormElement): void {
    const colmenaSelect = form.querySelector<any>("#inspeccion-colmena")!;
    const fechaInput = form.querySelector<any>("#inspeccion-fecha")!;
    const poblacionSelect = form.querySelector<any>("#inspeccion-poblacion")!;
    const reinaCheckbox = form.querySelector<any>("#inspeccion-reina")!;
    const posturaCheckbox = form.querySelector<any>("#inspeccion-postura")!;
    const sanidadSelect = form.querySelector<any>("#inspeccion-sanidad")!;
    const enfermedadesInput = form.querySelector<any>("#inspeccion-enfermedades")!;
    const noEvaluadoCheckbox = form.querySelector<any>("#inspeccion-no-evaluado")!;
    const notasTextarea = form.querySelector<any>("#inspeccion-notas")!;
    colmenaSelect.value = "";
    fechaInput.value = this.today;
    poblacionSelect.value = "media";
    reinaCheckbox.checked = false;
    posturaCheckbox.checked = false;
    sanidadSelect.value = "bueno";
    enfermedadesInput.value = "";
    noEvaluadoCheckbox.checked = false;
    notasTextarea.value = "";
    this.colmenaId = "";
    this.noEvaluado = false;
    this.proximamente = null;
  }

  private navigateToListado(): void {
    dispatchNavigate(this, ROUTES.LISTADO_INSPECCIONES);
  }

  override render() {
    const sel = this.colmenaSeleccionada;

    return html`
    <form id="form-nueva-inspeccion" data-testid="form-nueva-inspeccion" class="wa-stack" @submit=${this.handleSubmit}>

      ${sel
        ? html`
            <wa-tag
              variant="brand"
              appearance="filled-outlined"
              size="m"
              with-remove
              class="wa-align-self-start"
              data-testid="inspeccion-colmena-activa"
              @wa-remove=${this.limpiarColmena}
            >
              <wa-icon name="cube"></wa-icon>
              <strong>${sel.numeroColmena}</strong> · ${this.getApiarioName(sel.apiarioId)}
            </wa-tag>`
        : nothing}

      <div class="wa-grid wa-gap-s zi-tiles">
        <button type="button" class="wa-stack wa-align-items-center wa-justify-content-center wa-gap-2xs wa-text-center wa-border-radius-l zi-tile wa-brand" data-testid="tile-salud" @click=${this.irASalud}>
          <wa-icon name="heart-pulse"></wa-icon>
          <span>Salud de la colmena</span>
        </button>
        <button type="button" class="wa-stack wa-align-items-center wa-justify-content-center wa-gap-2xs wa-text-center wa-border-radius-l zi-tile wa-success" data-testid="tile-voz"
                @click=${() => this.mostrarProximamente("Nota de voz", "microphone")}>
          <wa-badge class="zi-tile__soon" variant="neutral" appearance="filled" pill size="s">Próximamente</wa-badge>
          <wa-icon name="microphone"></wa-icon>
          <span>Agregar nota de voz</span>
        </button>
        <button type="button" class="wa-stack wa-align-items-center wa-justify-content-center wa-gap-2xs wa-text-center wa-border-radius-l zi-tile zi-tone-info" data-testid="tile-foto"
                @click=${() => this.mostrarProximamente("Fotos de la inspección", "camera")}>
          <wa-badge class="zi-tile__soon" variant="neutral" appearance="filled" pill size="s">Próximamente</wa-badge>
          <wa-icon name="camera"></wa-icon>
          <span>Agregar foto</span>
        </button>
        <button type="button" class="wa-stack wa-align-items-center wa-justify-content-center wa-gap-2xs wa-text-center wa-border-radius-l zi-tile wa-warning" data-testid="tile-mover" @click=${this.moverColmena}>
          <wa-icon name="truck"></wa-icon>
          <span>Mover colmena</span>
        </button>
      </div>

      ${this.proximamente
        ? html`<en-construccion banner titulo=${this.proximamente.titulo} icono=${this.proximamente.icono}></en-construccion>`
        : nothing}

      <wa-card>
        <h2 slot="header" class="wa-heading-s">Datos de la inspección</h2>
        <div class="wa-stack">
          <div class="form-group">
            <wa-select
              id="inspeccion-colmena"
              data-testid="inspeccion-colmena"
              name="colmenaId"
              placeholder="Seleccione la colmena a revisar"
              required
              with-clear
              size="medium"
              @change=${this.handleColmenaChange}
            >
              <span slot="label" class="wa-form-control-label">Colmena a inspeccionar</span>
              ${this.colmenas.map(
          (c) => html`<wa-option value=${c.id}>
                  ${c.numeroColmena} (${this.getApiarioName(c.apiarioId)})
                </wa-option>`
      )}
            </wa-select>
          </div>

          <div class="form-group">
            <wa-input
              id="inspeccion-fecha"
              data-testid="inspeccion-fecha"
              name="fecha"
              type="date"
              label="Fecha de la inspección"
              value=${this.today}
              size="medium"
              required
            ></wa-input>
          </div>

          <div class="form-group">
            <wa-radio-group
              id="inspeccion-poblacion"
              data-testid="inspeccion-poblacion"
              name="poblacion"
              orientation="horizontal"
              value="media"
              size="m"
              required
            >
              <span slot="label" class="wa-form-control-label">Nivel de Población</span>
              <wa-radio appearance="button" value="baja">Baja</wa-radio>
              <wa-radio appearance="button" value="media">Media (Normal)</wa-radio>
              <wa-radio appearance="button" value="alta">Alta (Fuerte)</wa-radio>
            </wa-radio-group>
          </div>

          <wa-checkbox-group size="l">
            <span slot="label" class="wa-form-control-label">Observaciones de cría</span>
            <wa-checkbox id="inspeccion-reina" data-testid="inspeccion-reina" name="reinaVista">
              <span class="wa-cluster wa-gap-2xs wa-font-weight-semibold">
                <wa-icon name="crown"></wa-icon> Reina vista
              </span>
            </wa-checkbox>
            <wa-checkbox id="inspeccion-postura" data-testid="inspeccion-postura" name="tienePostura">
              <span class="wa-cluster wa-gap-2xs wa-font-weight-semibold">
                <wa-icon name="egg"></wa-icon> Tiene postura / Cría presente
              </span>
            </wa-checkbox>
          </wa-checkbox-group>
        </div>
      </wa-card>

      <wa-card id="inspeccion-seccion-salud">
        <h2 slot="header" class="wa-heading-s">Salud y observaciones</h2>
        <div class="wa-stack">
          <div class="form-group">
            <wa-radio-group
              id="inspeccion-sanidad"
              data-testid="inspeccion-sanidad"
              name="estadoSanitario"
              orientation="horizontal"
              value="bueno"
              size="m"
              required
            >
              <span slot="label" class="wa-form-control-label">Estado Sanitario General</span>
              <wa-radio appearance="button" value="bueno">Bueno</wa-radio>
              <wa-radio appearance="button" value="alerta">Alerta</wa-radio>
              <wa-radio appearance="button" value="enferma">Enferma</wa-radio>
            </wa-radio-group>
          </div>

          <div class="form-group">
            <wa-input
              id="inspeccion-enfermedades"
              data-testid="inspeccion-enfermedades"
              name="enfermedadesDetectadas"
              placeholder="Ej: Varroa, Loque americana, etc."
              with-clear
              size="medium"
              ?disabled=${this.noEvaluado}
            >
              <span slot="label" class="wa-form-control-label">Enfermedades o plagas (opcional)</span>
            </wa-input>
            <wa-checkbox
              id="inspeccion-no-evaluado"
              data-testid="inspeccion-no-evaluado"
              name="noEvaluado"
              size="medium"
              style="margin-top: var(--wa-space-xs);"
              @change=${(e: Event) => { this.noEvaluado = !!(e.target as any).checked; }}
            >
              No evalué enfermedades en esta visita
            </wa-checkbox>
          </div>

          <div class="form-group">
            <wa-textarea
              id="inspeccion-notas"
              data-testid="inspeccion-notas"
              name="notas"
              label="Notas y observaciones de campo"
              placeholder="Escribí las observaciones sanitarias o de manejo..."
              rows="3"
              size="medium"
            ></wa-textarea>
          </div>
        </div>
      </wa-card>

      <div id="inspeccion-feedback" data-testid="inspeccion-feedback" class="feedback-container" aria-live="polite">
        ${this.feedback.render()}
      </div>

      <div class="wa-stack wa-gap-s">
        <wa-button
          id="inspeccion-submit-btn"
          data-testid="inspeccion-submit-btn"
          type="submit"
          variant="brand"
          appearance="accent"
          size="large"
          ?loading=${this.loading}
        >
          <wa-icon slot="start" name="circle-check"></wa-icon>
          Guardar
        </wa-button>
        <wa-button
          id="inspeccion-cancel-btn"
          data-testid="inspeccion-cancel-btn"
          type="button"
          variant="neutral"
          appearance="outlined"
          @click=${() => this.navigateToListado()}
        >
          Volver
        </wa-button>
      </div>
    </form>
  `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "formulario-inspeccion": FormularioInspeccion;
  }
}
