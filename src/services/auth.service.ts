import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type Unsubscribe,
  type User as FirebaseUser
} from "firebase/auth";
import { auth } from "../config/firebase";
import { type AuthProvider } from "./auth.interface";

export interface UserCredentials {
  email: string;
  password: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
}

/**
 * Convierte un usuario de Firebase en un UserProfile local.
 */
function toUserProfile(firebaseUser: FirebaseUser): UserProfile {
  return {
    uid: firebaseUser.uid,
    email: firebaseUser.email || "",
    displayName: firebaseUser.displayName || "Usuario"
  };
}

/**
 * Servicio de Autenticación y Contexto de Usuario para Ziumeñ.
 * Utiliza Firebase Authentication para identificar al apicultor actual
 * y garantizar el aislamiento de datos.
 */
export class AuthService implements AuthProvider {
  private currentUser: UserProfile | null = null;
  /** Se resuelve una sola vez, cuando Firebase informa el estado inicial de la sesión. */
  private readonly authReady = Promise.withResolvers<void>();
  private authStateUnsubscribes = new Map<object, Unsubscribe[]>();

  constructor() {
    this.listenForAuthChanges();
  }

  /**
   * Inicia sesión con email y contraseña.
   */
  public async login(credentials: UserCredentials): Promise<UserProfile> {
    const userCredential = await signInWithEmailAndPassword(auth, credentials.email, credentials.password);
    const profile = toUserProfile(userCredential.user);
    this.currentUser = profile;
    return profile;
  }

  /**
   * Registra un nuevo usuario con email y contraseña.
   */
  public async register(credentials: UserCredentials): Promise<UserProfile> {
    const userCredential = await createUserWithEmailAndPassword(auth, credentials.email, credentials.password);
    const profile = toUserProfile(userCredential.user);
    this.currentUser = profile;
    return profile;
  }

  /**
   * Cierra la sesión del usuario actual.
   */
  public async logout(): Promise<void> {
    await signOut(auth);
    this.currentUser = null;
  }

  /**
   * Retorna el ID del usuario actual o null si no hay sesión.
   */
  public getCurrentUserId(): string | null {
    return this.currentUser?.uid || null;
  }

  /**
   * Retorna el perfil completo del usuario actual o null si no hay sesión.
   */
  public getCurrentUser(): UserProfile | null {
    return this.currentUser;
  }

  /**
   * Indica si hay un usuario autenticado.
   * Espera a que Firebase informe el estado inicial de la sesión y luego responde
   * según el usuario actual. Es seguro llamarlo varias veces y en cualquier momento.
   */
  public async isAuthenticated(): Promise<boolean> {
    await this.authReady.promise;
    return this.currentUser !== null;
  }

  /**
   * Suscribe un listener a los cambios de estado de autenticación asociado a un suscriptor.
   */
  public onAuthStateChangeFor(
    subscriber: object,
    callback: (userId: string | null) => void
  ): () => void {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser: FirebaseUser | null) => {
      callback(firebaseUser ? firebaseUser.uid : null);
    });
    const list = this.authStateUnsubscribes.get(subscriber) ?? [];
    list.push(unsubscribe);
    this.authStateUnsubscribes.set(subscriber, list);
    return unsubscribe;
  }

  /**
   * Cancela todas las suscripciones a cambios de autenticación registradas para el suscriptor indicado.
   */
  public unsubscribeFor(subscriber: object): void {
    const unsubscribes = this.authStateUnsubscribes.get(subscriber);
    if (!unsubscribes) return;
    unsubscribes.forEach((unsub) => unsub());
    this.authStateUnsubscribes.delete(subscriber);
  }

  /**
   * Escucha los cambios de autenticación de Firebase.
   */
  private listenForAuthChanges(): void {
    onAuthStateChanged(auth, (firebaseUser: FirebaseUser | null) => {
      this.currentUser = firebaseUser ? toUserProfile(firebaseUser) : null;
      this.authReady.resolve();
    });
  }


}

export const authService = new AuthService();
