import { nothing, type ReactiveController, type ReactiveControllerHost } from "lit";
import {type DocumentData, type Unsubscribe, type WithFieldValue} from "firebase/firestore";
import {type FirestoreService, SyncListener} from "../services";
import { ModeloBase } from "../models";

export type TaskStatus = "initial" | "pending" | "complete" | "error";

/**
 * Opciones de carga del controller.
 */
export interface FirestoreLoadOptions {
  autoLoad?: boolean;
}

/**
 * Callbacks de resultado de operaciones del controller.
 */
export interface FirestoreCallbacks {
  onSuccess?: (data: ModeloBase[]) => void;
  onError?: (error: unknown) => void;
}

/**
 * Opciones combinadas para FirestoreController: carga + callbacks.
 * Cada cliente puede usar solo la interfaz que necesita (ISP).
 */
export interface FirestoreControllerOptions extends FirestoreLoadOptions, FirestoreCallbacks {
}

export interface FirestoreRenderOptions {
  initial?: () => unknown;
  pending?: () => unknown;
  complete?: (data: ModeloBase[]) => unknown;
  error?: (error: unknown) => unknown;
}

/**
 * Controlador asíncrono genérico para manejar operaciones y estado de colecciones con FirestoreService.
 * Sigue el patrón de Asynchronous Tasks de Reactive Controllers de Lit.
 */
export class FirestoreController<T extends DocumentData = DocumentData> implements ReactiveController {
  private host: ReactiveControllerHost;
  private service: FirestoreService<T>;
  private options: FirestoreControllerOptions;
  private currentRunId = 0;
  private unsubSync: Unsubscribe | null = null;
  private connected = false;
  public status: TaskStatus = "initial";
  public value: ModeloBase[] = [];
  public error: unknown = null;

  constructor(
    host: ReactiveControllerHost,
    service: FirestoreService<T>,
    options: FirestoreControllerOptions = {}
  ) {
    this.host = host;
    this.service = service;
    this.options = { autoLoad: true, ...options };
    host.addController(this);
  }

  public get loading(): boolean {
    return this.status === "pending";
  }


  hostConnected(): void {
    this.connected = true;
    if (this.options.autoLoad !== false) {
      void this.loadAndAddListeners();
    }
  }

  private async loadAndAddListeners() {
    const auth = this.service.getAuthProvider();
    const authenticated = await auth.isAuthenticated();
    // El componente pudo salir de pantalla mientras esperábamos.
    if (!this.connected || !authenticated) return;

    // Si la primera carga falla, igual enganchamos el listener: cuando haya
    // sincronización vuelve a intentarlo. El error ya queda en this.error y onError.
    await this.loadDocuments().catch(() => {});
    if (!this.connected) return;

    const userId = auth.getCurrentUserId();
    if (userId) {
      this.unsubSync?.();
      const syncListener = new SyncListener(this.service.getFirestore());
      this.unsubSync = syncListener.onSynced(
          this.service.getCollectionName(),
          userId,
          () => { this.loadDocuments().catch(() => {}); }
      );
    }
  }

  hostDisconnected(): void {
    this.connected = false;
    // Invalida cualquier petición asíncrona pendiente para evitar carreras al reconectar
    this.currentRunId++;
    this.unsubSync?.();
    this.unsubSync = null;
  }

  /**
   * Ejecuta la carga asíncrona de todos los documentos de la colección.
   * Maneja condiciones de carrera ignorando respuestas obsoletas.
   */
  public async loadDocuments(): Promise<ModeloBase[]> {
    const runId = ++this.currentRunId;
    this.status = "pending";
    this.error = null;
    this.host.requestUpdate();

    try {
      const data = await this.service.getAll();
      if (this.esUltimoPedido(runId)) {
        this.value = data;
        this.status = "complete";
        this.options.onSuccess?.(data);
        this.host.requestUpdate();
      }
      return data;
    } catch (err) {
      if (this.esUltimoPedido(runId)) {
        this.error = err;
        this.status = "error";
        this.options.onError?.(err);
        this.host.requestUpdate();
      }
      throw err;
    }
  }

  private esUltimoPedido(runId: number) {
    return this.currentRunId === runId;
  }

  /**
   * Crea un nuevo documento en la colección.
   */
  public async create(data: WithFieldValue<Omit<T, "id">>): Promise<string> {
    const id = await this.service.create(data);
    return id;
  }

  /**
   * Renderiza condicionalmente según el estado de la tarea asíncrona.
   */
  public render(renderers: FirestoreRenderOptions): unknown {
    switch (this.status) {
      case "initial":
        return renderers.initial ? renderers.initial() : (renderers.pending ? renderers.pending() : nothing);
      case "pending":
        return renderers.pending ? renderers.pending() : nothing;
      case "complete":
        return renderers.complete ? renderers.complete(this.value) : nothing;
      case "error":
        return renderers.error ? renderers.error(this.error) : nothing;
      default:
        return nothing;
    }
  }
}
