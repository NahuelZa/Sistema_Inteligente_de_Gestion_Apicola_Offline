import {
    collection,
    doc,
    addDoc,
    updateDoc,
    onSnapshot,
    query,
    where,
    type Firestore,
    type CollectionReference,
    type DocumentReference,
    type DocumentData,
    type WithFieldValue,
    type QuerySnapshot,
} from "firebase/firestore";
import {db as defaultDb} from "../config/firebase";
import {authService} from "./auth.service";
import {type AuthProvider} from "./auth.interface";
import {type  ModeloBase} from "../models";

export type DocumentWithId<T> = T & { id: string, estaSincronizado?: boolean };
/** Cuánto esperamos al servidor cuando la caché local viene vacía y hay conexión. */
const ESPERA_SERVIDOR_MS = 3_000;

/**
 * Clase genérica para abstraer y encapsular el acceso y operaciones con colecciones de Cloud Firestore.
 * Proporciona métodos CRUD, persistencia offline transparente y filtrado por usuario autenticado.
 *
 * Los servicios concretos deben sobreescribir `createModel()` para retornar instancias de clases modelo
 * en lugar de objetos planos, aprovechando el método `esActivo()` de ModeloBase.
 */
export class FirestoreService<T extends DocumentData = DocumentData> {
    private static instances: Set<FirestoreService<any>> = new Set();
    protected readonly firestore: Firestore;
    protected readonly collectionName: string;
    private readonly auth: AuthProvider;

    /**
     * Crea una instancia de la clase modelo a partir de los datos crudos de Firestore.
     * Los servicios concretos deben sobreescribir este método para retornar su clase modelo específica.
     * @param raw Datos crudos del documento con su ID.
     * @returns Instancia de la clase modelo correspondiente.
     */
    protected createModel(raw: T & { id: string }): ModeloBase {
        return raw as unknown as ModeloBase;
    }

    constructor(collectionName: string, options: { firestore?: Firestore; auth?: AuthProvider } = {}) {
        if (!collectionName || collectionName.trim() === "") {
            throw new Error("El nombre de la colección no puede estar vacío.");
        }
        this.collectionName = collectionName;
        this.firestore = options.firestore ?? defaultDb;
        this.auth = options.auth ?? authService;
        FirestoreService.instances.add(this);
    }

    /**
     * Retorna todas las instancias registradas de FirestoreService.
     */
    public static getInstances(): FirestoreService<any>[] {
        return Array.from(FirestoreService.instances);
    }

    /**
     * Obtiene la instancia de Firestore inyectada.
     */
    public getFirestore(): Firestore {
        return this.firestore;
    }

    /**
     * Obtiene el proveedor de autenticación inyectado.
     */
    public getAuthProvider(): AuthProvider {
        return this.auth;
    }

    /**
     * Obtiene el nombre de la colección gestionada por este servicio.
     */
    public getCollectionName(): string {
        return this.collectionName;
    }

    /**
     * Obtiene la referencia a la colección actual.
     */
    public getCollectionRef(): CollectionReference<DocumentData> {
        return collection(this.firestore, this.collectionName);
    }

    /**
     * Obtiene la referencia a un documento específico por su ID.
     */
    public getDocRef(id: string): DocumentReference<DocumentData> {
        return doc(this.firestore, this.collectionName, id);
    }

    /**
     * Crea un nuevo documento asociándolo obligatoriamente al usuario autenticado actual y con timestamp local.
     * @param data Datos del documento a almacenar.
     * @returns Identificador asignado al nuevo documento.
     */
    protected async validarReferencias(_data: DocumentData, _userId: string): Promise<void> {
    }

    @FirestoreService.withTimeout(5_000)
    public async create(data: WithFieldValue<Omit<T, "id">>): Promise<string> {
        const currentUserId = this.auth.getCurrentUserId();
        if (!currentUserId) {
            throw new Error("Operación rechazada: Usuario no autenticado.");
        }

        const payload: DocumentData = {
            ...(data as DocumentData),
            userId: currentUserId,
            createdAtLocal: (data as any).createdAtLocal || new Date().toISOString(),
        };

        await this.validarReferencias(payload, currentUserId);

        const colRef = this.getCollectionRef();
        const docRef = await addDoc(colRef, payload as WithFieldValue<DocumentData>);
        return docRef.id;
    }

    /**
     * Actualiza parcialmente un documento específico por su ID asegurando que el usuario esté autenticado.
     * @param id Identificador del documento a actualizar.
     * @param data Campos a actualizar en el documento.
     */
    @FirestoreService.withTimeout(5_000)
    public async update(id: string, data: Partial<T>): Promise<void> {
        const currentUserId = this.auth.getCurrentUserId();
        if (!currentUserId) {
            throw new Error("Operación rechazada: Usuario no autenticado.");
        }

        const docRef = this.getDocRef(id);
        await updateDoc(docRef, data as DocumentData);
    }


    /**
     * Elimina un documento específico por su ID asegurando que el usuario esté autenticado.
     * @param id Identificador del documento a eliminar.

     @FirestoreService.withTimeout(3_000)
      public async delete(id: string): Promise<void> {
      const currentUserId = this.auth.getCurrentUserId();
      if (!currentUserId) {
      throw new Error("Operación rechazada: Usuario no autenticado.");
      }

      const docRef = this.getDocRef(id);
      await deleteDoc(docRef);
      }
     */
    /**
     * Decorador que envuelve un método asíncrono con un timeout.
     * Si el método no resuelve en el tiempo especificado, rechaza con un Error de Timeout.
     * El mensaje se resuelve dinámicamente usando collectionName.
     */
    private static withTimeout(ms: number) {
        return function (_target: any, _propertyKey: string, descriptor: PropertyDescriptor) {
            const originalMethod = descriptor.value;

            descriptor.value = async function (this: FirestoreService<any>, ...args: any[]): Promise<any> {
                const collectionName = this.collectionName;
                const timeoutMessage = `Timeout: La operación en "${collectionName}" tardó más de ${ms / 1000}s en responder.`;
                //si es timeout estando offline, es normal y lo ignoro; si es otro error, aviso al usuario
                return Promise.race([
                    originalMethod.apply(this, args),
                    new Promise<never>((_, reject) => {
                        setTimeout(() => {
                            const err = new Error(timeoutMessage);
                            err.name = "TimeoutError";
                            reject(err);
                        }, ms);
                    })
                ]);
            };

            return descriptor;
        };
    }

    /**
     * Obtiene todos los documentos de la colección pertenecientes al usuario actual (aislamiento multi-tenancy).
     * Los mapea a instancias de clase modelo usando `createModel()`.
     * @param userId Identificador de usuario opcional para filtrar explícitamente.
     * @returns Lista de instancias de modelo del usuario con estado de sincronización.
     */
    public async getAll(userId?: string): Promise<ModeloBase[]> {
        const targetUserId = userId || this.auth.getCurrentUserId();
        if (!targetUserId) {
            throw new Error(`Operación rechazada: No se puede obtener "${this.collectionName}" sin usuario autenticado.`);
        }

        const colRef = this.getCollectionRef();
        const createdQuery = query(colRef, where("userId", "==", targetUserId));

        return new Promise((resolve, reject) => {
            let temporizador: ReturnType<typeof setTimeout> | undefined;
            let terminado = false;

            const terminar = (snapshot: QuerySnapshot<DocumentData>) => {
                if (terminado) return;
                terminado = true;
                clearTimeout(temporizador);
                unsubscribe(); // lectura puntual: no dejamos el listener abierto
                resolve(this.snapshotAModelos(snapshot));
            };

            const unsubscribe = onSnapshot(
                createdQuery,
                {includeMetadataChanges: true},
                (snapshot) => {
                    // Caché vacía con conexión: puede ser un dispositivo nuevo y el servidor
                    // todavía no respondió. Esperamos un momento antes de responder "sin datos".
                    const cacheVacia = snapshot.metadata?.fromCache && snapshot.empty;
                    if (cacheVacia && navigator.onLine) {
                        temporizador ??= setTimeout(() => terminar(snapshot), ESPERA_SERVIDOR_MS);
                        return;
                    }
                    terminar(snapshot);
                },
                (error) => {
                    terminado = true;
                    clearTimeout(temporizador);
                    reject(error);
                }
            );
        });
    }

    /** Convierte un snapshot de Firestore en instancias de modelo con su estado de sincronización. */
    private snapshotAModelos(snapshot: QuerySnapshot<DocumentData>): ModeloBase[] {
        return snapshot.docs.map((docSnap) => {
            const rawData = {
                ...(docSnap.data() as T),
                id: docSnap.id,
            };
            const model = this.createModel(rawData);
            model.marcarComoSincronizado(!docSnap.metadata.hasPendingWrites);
            return model;
        });
    }

    /**
     * Obtiene todos los documentos activos de la colección.
     * Utiliza el método esActivo() de ModeloBase para determinar si un documento está activo,
     * permitiendo que cada modelo defina su propia lógica de negocio.
     * @param userId Identificador de usuario opcional para filtrar explícitamente.
     * @returns Lista de documentos activos del usuario.
     */
    public async getAllActivos(userId?: string): Promise<ModeloBase[]> {
        const todos = await this.getAll(userId);
        return todos.filter(each => each.esActivo());
    }
}

