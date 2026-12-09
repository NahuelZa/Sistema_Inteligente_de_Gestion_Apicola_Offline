import { LitElement, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { FeedbackController } from "../../controllers";
import { authService } from "../../services";
import { ROUTES } from "../../constants";
import { dispatchNavigate } from "../../utils";
import bgImg from "../../assets/background.jpg";

/**
 * Vista de inicio de sesión y registro para BeeKeep.
 * Permite al usuario iniciar sesión o crear una nueva cuenta con Firebase Auth.
 */
@customElement("login-view")
export class LoginView extends LitElement {
  @state() private mode: "login" | "register" = "login";
  @state() private loading = false;
  private feedback = new FeedbackController(this);

  override createRenderRoot() {
    return this;
  }

  private async handleSubmit(event: Event): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;

    const emailInput = form.querySelector<any>("#auth-email")!;
    const passwordInput = form.querySelector<any>("#auth-password")!;

    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();

    if (!email || !password) {
      this.feedback.show("Completá el email y la contraseña.", "warning");
      return;
    }

    try {
      this.loading = true;

      if (this.mode === "login") {
        await authService.login({ email, password });
        this.feedback.show("¡Bienvenido!", "success");
      } else {
        await authService.register({ email, password });
        this.feedback.show("¡Cuenta creada! Ya estás conectado.", "success");
      }

      // Redirigir a la vista principal después del login exitoso
      setTimeout(() => {
        dispatchNavigate(this, ROUTES.HOME);
      }, 500);
    } catch (error: any) {
      console.error("Error de autenticación:", error);
      const message = this.getAuthErrorMessage(error?.code);
      this.feedback.show(message, "danger");
    } finally {
      this.loading = false;
    }
  }

  private toggleMode() {
    this.mode = this.mode === "login" ? "register" : "login";
    this.feedback.clear();
  }

  private getAuthErrorMessage(code: string): string {
    switch (code) {
      case "auth/email-already-in-use":
        return "Este email ya está registrado. Usá otro o iniciá sesión.";
      case "auth/invalid-email":
        return "El email no es válido.";
      case "auth/weak-password":
        return "La contraseña debe tener al menos 6 caracteres.";
      case "auth/user-not-found":
        return "No hay cuenta con ese email.";
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return "La contraseña o el usuario es incorrecto.";
      case "auth/quota-exceeded":
      case "auth/too-many-requests":
        return "Demasiados intentos o cuota de verificación excedida. Intentá más tarde.";
      default:
        return "Error al conectar. Verificá tus datos e intentá de nuevo.";
    }
  }

  override render() {
    const esLogin = this.mode === "login";
    const title = esLogin ? "Iniciar sesión" : "Crear cuenta";
    const subtitle = esLogin
        ? "Ingresá para ver tus apiarios y colmenas."
        : "Creá tu cuenta para empezar a registrar tus apiarios.";
    const submitLabel = title;
    const toggleLabel = esLogin ? "¿No tenés cuenta? Creá una" : "¿Ya tenés cuenta? Iniciá sesión";

    return html`
      <div class="zi-login">
        <img class="zi-login__imagen" src=${bgImg} alt="" />
        <section class="wa-stack wa-align-items-center wa-justify-content-center wa-gap-2xs wa-text-center zi-login__hero">          
          <span class="zi-login__logo">🐝</span>
          <h1 class="zi-login__marca">Ziumeñ</h1>
          <p class="zi-login__tagline">Tu apiario, siempre en control</p>
        </section>

        <section class="zi-login__panel">
          <div class="wa-stack zi-login__card">
            <div>
              <h2 data-testid="auth-heading" class="wa-heading-xl zi-login__titulo">${title}</h2>
              <p class="wa-body-m zi-login__subtitulo">${subtitle}</p>
            </div>

            <form id="form-auth" class="wa-stack" @submit=${this.handleSubmit}>
              <div class="form-group">
                <wa-input
                    id="auth-email"
                    data-testid="auth-email"
                    name="email"
                    type="email"
                    placeholder="tu@email.com"
                    required
                    with-clear
                    size="medium"
                >
                  <span slot="label" class="wa-form-control-label">Email</span>
                </wa-input>
              </div>

              <div class="form-group">
                <wa-input
                    id="auth-password"
                    data-testid="auth-password"
                    name="password"
                    type="password"
                    placeholder="Contraseña"
                    required
                    password-toggle
                    size="medium"
                >
                  <span slot="label" class="wa-form-control-label">Contraseña</span>
                </wa-input>
              </div>

              <div id="auth-feedback" data-testid="auth-feedback" class="feedback-container" aria-live="polite">
                ${this.feedback.render()}
              </div>

              <div class="wa-stack wa-gap-s">
                <wa-button
                    id="auth-submit-btn"
                    data-testid="auth-submit-btn"
                    type="submit"
                    variant="brand"
                    appearance="accent"
                    size="large"
                    ?loading=${this.loading}
                >
                  <wa-icon slot="start" name="arrow-right-to-bracket"></wa-icon>
                  ${submitLabel}
                </wa-button>

                <wa-button
                    data-testid="auth-toggle-mode"
                    type="button"
                    variant="neutral"
                    appearance="outlined"
                    size="large"
                    @click=${() => this.toggleMode()}
                >
                  ${toggleLabel}
                </wa-button>
              </div>
            </form>
          </div>
        </section>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "login-view": LoginView;
  }
}
