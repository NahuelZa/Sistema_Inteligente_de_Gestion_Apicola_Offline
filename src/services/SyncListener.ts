import { collection, query, where, onSnapshot, waitForPendingWrites, type Firestore, type Unsubscribe } from "firebase/firestore";
import { db as defaultDb } from "../config/firebase";

/**
 * Clase dedicada a gestionar listeners de sincronización con Firestore.
 * Separa la responsabilidad de monitoreo de sync de las operaciones CRUD de FirestoreService,
 * cumpliendo con el principio SRP (Single Responsibility Principle).
 */
export class SyncListener {
  private firestore: Firestore;
  private unsubscribes = new Map<object, Unsubscribe[]>();

  constructor(firestore: Firestore = defaultDb) {
    this.firestore = firestore;
  }

  /**
   * Espera a que todas las escrituras locales pendientes se confirmen con el servidor.
   */
  public async waitForPendingWrites(): Promise<void> {
    await waitForPendingWrites(this.firestore);
  }

  /**
   * Registra una función de desuscripción asociada a un suscriptor.
   */
  private registerUnsubscribe(subscriber: object, unsubscribe: Unsubscribe): void {
    const list = this.unsubscribes.get(subscriber) ?? [];
    list.push(unsubscribe);
    this.unsubscribes.set(subscriber, list);
  }

  /**
   * Suscribe un listener a nivel de colección que invoca el callback cuando todas las escrituras pendientes
   * del usuario han sido sincronizadas con el servidor, asociado a un suscriptor para su posterior limpieza.
   * @param subscriber Objeto dueño de la suscripción (ej. el controlador que la registra).
   * @param collectionName Nombre de la colección a monitorear.
   * @param userId Identificador del usuario.
   * @param callback Callback invocado cuando no quedan escrituras pendientes y hay documentos en la colección.
   * @returns Función Unsubscribe para cancelar la suscripción.
   */
  public onSyncedFor(
    subscriber: object,
    collectionName: string,
    userId: string,
    callback: () => void
  ): Unsubscribe {
    const colRef = collection(this.firestore, collectionName);
    const userQuery = query(colRef, where("userId", "==", userId));

    const unsubscribe = onSnapshot(
      userQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const hasPending = snapshot.docs.some((d) => d.metadata.hasPendingWrites);
        if (!hasPending && snapshot.docs.length > 0) {
          callback();
        }
      },
      (error) => {
        console.error(`Error en listener de sincronización para "${collectionName}":`, error);
      }
    );
    this.registerUnsubscribe(subscriber, unsubscribe);
    return unsubscribe;
  }

  /**
   * Suscribe un listener para observar en tiempo real si existen escrituras pendientes de sincronización (offline)
   * para los documentos del usuario en esta colección, asociado a un suscriptor para su posterior limpieza.
   * @param subscriber Objeto dueño de la suscripción (ej. el controlador que la registra).
   * @param collectionName Nombre de la colección a monitorear.
   * @param userId Identificador del usuario.
   * @param callback Callback que recibe un booleano indicando si hay escrituras pendientes.
   * @returns Función Unsubscribe para cancelar la suscripción.
   */
  public onPendingWritesChangeFor(
    subscriber: object,
    collectionName: string,
    userId: string,
    callback: (hasPending: boolean) => void
  ): Unsubscribe {
    const colRef = collection(this.firestore, collectionName);
    const userQuery = query(colRef, where("userId", "==", userId));

    const unsubscribe = onSnapshot(
      userQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        callback(snapshot.metadata.hasPendingWrites);
      },
      (error) => {
        console.error(`Error en listener de pending writes para "${collectionName}":`, error);
      }
    );
    this.registerUnsubscribe(subscriber, unsubscribe);
    return unsubscribe;
  }

  /**
   * Cancela todas las suscripciones registradas para el suscriptor indicado.
   */
  public unsubscribeFor(subscriber: object): void {
    const unsubscribes = this.unsubscribes.get(subscriber);
    if (!unsubscribes) return;
    unsubscribes.forEach((unsub) => unsub());
    this.unsubscribes.delete(subscriber);
  }
}

export const syncListener = new SyncListener();
