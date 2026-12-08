import { LitElement, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import {
    agregarFrase,
    mensajeDeErrorDictado,
    obtenerConstructorReconocimiento,
    unirTranscripcion,
    type EventoResultadoReconocimiento,
    type Reconocimiento,
} from "../../voz/dictado";

/** Corte de seguridad: no dejamos el micrófono abierto indefinidamente. */
const MAX_DICTADO_MS = 120_000;

/**
 * Captura de una nota: dictado por voz o escritura, con el texto siempre editable.
 * No llama a ningún servicio: emite el evento "nota-lista" con { texto }.
 */
@customElement("nota-voz")
export class NotaVoz extends LitElement {
    @property({ type: String }) lang = "es-AR";
    @property({ type: Number, attribute: "max-caracteres" }) maxCaracteres = 2000;
    /** Mientras el padre procesa la nota, se bloquea la edición y se muestra el botón cargando. */
    @property({ type: Boolean }) procesando = false;

    @state() private texto = "";
    @state() private interino = "";
    @state() private escuchando = false;
    @state() private error: string | null = null;
    @state() private enLinea = navigator.onLine;

    private soportaDictado = obtenerConstructorReconocimiento() !== null;
    private reconocimiento: Reconocimiento | null = null;
    private quiereEscuchar = false;
    private base = "";
    private finales: string[] = [];
    private temporizador: ReturnType<typeof setTimeout> | null = null;

    override createRenderRoot() {
        return this;
    }

    override connectedCallback(): void {
        super.connectedCallback();
        window.addEventListener("online", this.alCambiarRed);
        window.addEventListener("offline", this.alCambiarRed);
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        window.removeEventListener("online", this.alCambiarRed);
        window.removeEventListener("offline", this.alCambiarRed);
        this.detenerDictado(true);
    }

    private alCambiarRed = (): void => {
        this.enLinea = navigator.onLine;
    };

    // ---------- Dictado ----------

    private alternarDictado(): void {
        if (this.escuchando) this.detenerDictado();
        else this.iniciarDictado();
    }

    private iniciarDictado(): void {
        const Constructor = obtenerConstructorReconocimiento();
        if (!Constructor) return;

        this.error = null;
        this.base = this.texto.trim();
        this.finales = [];
        this.interino = "";

        const reconocimiento = new Constructor();
        reconocimiento.lang = this.lang;
        reconocimiento.continuous = true;
        reconocimiento.interimResults = true;
        reconocimiento.onresult = (evento) => this.alResultado(evento);
        reconocimiento.onerror = (evento) => this.alError(evento.error);
        reconocimiento.onend = () => this.alTerminar();

        this.reconocimiento = reconocimiento;
        this.quiereEscuchar = true;

        try {
            reconocimiento.start();
        } catch {
            this.quiereEscuchar = false;
            this.reconocimiento = null;
            this.error = "No se pudo iniciar el dictado. Probá de nuevo.";
            return;
        }

        this.escuchando = true;
        this.temporizador = setTimeout(() => this.detenerDictado(), MAX_DICTADO_MS);
    }

    /** @param descartar true para cortar de inmediato (por ejemplo, al salir de la pantalla). */
    private detenerDictado(descartar = false): void {
        this.quiereEscuchar = false;
        if (this.temporizador) {
            clearTimeout(this.temporizador);
            this.temporizador = null;
        }
        if (descartar) this.reconocimiento?.abort();
        else this.reconocimiento?.stop();
    }

    private alResultado(evento: EventoResultadoReconocimiento): void {
        let interino = "";
        for (let i = evento.resultIndex; i < evento.results.length; i++) {
            const resultado = evento.results[i];
            const frase = resultado[0]?.transcript ?? "";
            if (resultado.isFinal) this.finales = agregarFrase(this.finales, frase);
            else interino += frase;
        }
        this.texto = unirTranscripcion(this.base, this.finales).slice(0, this.maxCaracteres);
        this.interino = interino.trim();
    }

    private alError(codigo: string): void {
        if (codigo === "aborted") return;
        this.error = mensajeDeErrorDictado(codigo);
        // Ninguno de estos errores se arregla reintentando solo: no reiniciamos.
        this.quiereEscuchar = false;
    }

    private alTerminar(): void {
        if (this.quiereEscuchar && this.reconocimiento) {
            // El navegador corta solo tras un silencio: seguimos mientras la persona no termine.
            try {
                this.reconocimiento.start();
                return;
            } catch {
                // si no se puede reiniciar, cerramos normalmente
            }
        }
        this.cerrarDictado();
    }

    private cerrarDictado(): void {
        if (this.temporizador) {
            clearTimeout(this.temporizador);
            this.temporizador = null;
        }
        this.quiereEscuchar = false;
        this.escuchando = false;
        this.interino = "";
        this.reconocimiento = null;
    }

    // ---------- Acciones ----------

    private alEditar(evento: Event): void {
        this.texto = (evento.target as HTMLTextAreaElement).value;
    }

    private limpiar(): void {
        this.detenerDictado(true);
        this.texto = "";
        this.interino = "";
        this.error = null;
    }

    private enviar(): void {
        const texto = this.texto.trim();
        if (texto === "") return;
        this.dispatchEvent(
            new CustomEvent("nota-lista", { detail: { texto }, bubbles: true, composed: true })
        );
    }

    // ---------- Render ----------

    override render() {
        const puedeEnviar =
            this.texto.trim() !== "" && !this.escuchando && !this.procesando && this.enLinea;

        return html`
      <section class="zi-voz" data-testid="nota-voz">
        ${!this.enLinea
            ? html`<div class="zi-aviso zi-aviso--warn" role="status" data-testid="nota-voz-sin-red">
              Sin conexión: el dictado y la interpretación con IA necesitan internet. Podés ir
              escribiendo la nota, pero solo se puede enviar con conexión.
            </div>`
            : nothing}

        ${this.soportaDictado
            ? html`
              <div class="zi-voz__mic">
                <button
                  type="button"
                  class="zi-mic ${this.escuchando ? "zi-mic--activo" : ""}"
                  data-testid="nota-voz-mic"
                  aria-pressed=${this.escuchando ? "true" : "false"}
                  aria-label=${this.escuchando ? "Terminar dictado" : "Empezar a dictar"}
                  ?disabled=${this.procesando || !this.enLinea}
                  @click=${this.alternarDictado}
                >
                  <wa-icon name=${this.escuchando ? "stop" : "microphone"}></wa-icon>
                </button>
                <p class="zi-voz__estado" aria-live="polite" data-testid="nota-voz-estado">
                  ${this.escuchando ? "Escuchando… tocá para terminar" : "Tocá para dictar"}
                </p>
              </div>`
            : html`<div class="zi-aviso" data-testid="nota-voz-sin-soporte">
              Tu navegador no permite dictado por voz. Usá Chrome o Edge, o escribí la nota.
            </div>`}

        ${this.error
            ? html`<div class="zi-aviso zi-aviso--error" role="alert" data-testid="nota-voz-error">
              ${this.error}
            </div>`
            : nothing}

        <wa-textarea
          data-testid="nota-voz-texto"
          label="Nota"
          placeholder="Dictá o escribí lo que hiciste. Ej: Hoy revisé la colmena 3 del apiario Norte, población alta, vi la reina, hay varroa."
          rows="5"
          maxlength=${this.maxCaracteres}
          .value=${this.texto}
          ?disabled=${this.escuchando || this.procesando}
          @input=${this.alEditar}
        ></wa-textarea>

        ${this.interino
            ? html`<p class="zi-voz__interino" data-testid="nota-voz-interino">${this.interino}…</p>`
            : nothing}
        <p class="zi-voz__contador">${this.texto.length} / ${this.maxCaracteres}</p>

        <p class="zi-voz__privacidad">
          El dictado lo procesa el servicio de voz de tu navegador. Al interpretar la nota, su
          texto y los nombres de tus apiarios y colmenas se envían a un servicio de IA (Google
          Gemini, nivel gratuito). No incluyas datos personales ni sensibles.
        </p>

        <div class="zi-form__actions">
          <wa-button
            data-testid="nota-voz-enviar"
            variant="brand"
            appearance="accent"
            size="large"
            class="zi-btn-block"
            ?disabled=${!puedeEnviar}
            ?loading=${this.procesando}
            @click=${this.enviar}
          >
            <wa-icon slot="start" name="wand-magic-sparkles"></wa-icon>
            Interpretar nota
          </wa-button>
          <wa-button
            data-testid="nota-voz-limpiar"
            variant="neutral"
            appearance="outlined"
            class="zi-btn-block"
            ?disabled=${this.procesando || (this.texto === "" && !this.escuchando)}
            @click=${this.limpiar}
          >
            Borrar
          </wa-button>
        </div>
      </section>
    `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "nota-voz": NotaVoz;
    }
}