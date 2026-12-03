import { FirestoreService } from "./FirestoreService";
import type { Apiario, Colmena, HistorialTraslado } from "../models";
import { ApiarioModel, ColmenaModel, HistorialTrasladoModel, ModeloBase } from "../models";
import { COLLECTIONS } from "../constants";
import { writeBatch, doc, collection, getDoc } from "firebase/firestore";


export interface RegistrarTrasladoDTO {
  colmenaId: string;
  apiarioOrigenId: string;
  apiarioDestinoId: string;
  fecha: string;
  motivo: string;
  notas?: string;
}

export interface RegistrarTrasladoBatchDTO {
  colmenas: Array<{ colmenaId: string; apiarioOrigenId: string }>;
  apiarioDestinoId: string;
  fecha: string;
  motivo: string;
  notas?: string;
}

export class TrasladoService extends FirestoreService<HistorialTraslado> {
  constructor() {
    super(COLLECTIONS.HISTORIAL_TRASLADOS);
  }

  protected createModel(raw: HistorialTraslado & { id: string }): ModeloBase {
    return new HistorialTrasladoModel(raw);
  }

  /**
   * Obtiene todos los traslados registrados para una colmena específica.
   * @param colmenaId Identificador de la colmena.
   * @returns Lista de traslados ordenados por fecha.
   */
  public async getTrasladosPorColmena(colmenaId: string): Promise<HistorialTrasladoModel[]> {
    const all = await this.getAll();
    const filtered: HistorialTrasladoModel[] = all
        .filter((t) => (t as HistorialTrasladoModel).colmenaId === colmenaId) as any;
    return filtered.sort(
        (a, b) => b.fecha.localeCompare(a.fecha)
    );
  }

  /** Devuelve el usuario actual o rechaza si no hay sesión. */
  private getUserIdOrThrow(): string {
    const userId = this.getAuthProvider().getCurrentUserId();
    if (!userId) throw new Error("Usuario no autenticado");
    return userId;
  }

  /** Verifica que el apiario de destino exista y no esté dado de baja. */
  private async validarApiarioDestino(apiarioId: string): Promise<void> {
    const snap = await getDoc(doc(this.firestore, COLLECTIONS.APIARIOS, apiarioId));
    if (!snap.exists()) {
      throw new Error("El apiario de destino no existe.");
    }
    const apiario = new ApiarioModel({ ...(snap.data() as Apiario), id: snap.id });
    if (!apiario.esActivo()) {
      throw new Error(`El apiario de destino "${apiario.nombre}" está dado de baja.`);
    }
  }

  /** Verifica que la colmena a trasladar no esté dada de baja. */
  private validarColmenaActiva(data: Colmena, id: string): void {
    const colmena = new ColmenaModel({ ...data, id });
    if (!colmena.esActivo()) {
      throw new Error(`La colmena ${data.numeroColmena} está inactiva y no se puede trasladar.`);
    }
  }

  /**
   * Ejecuta un traslado atómico de una colmena entre apiarios.
   * En una sola operación `writeBatch`:
   * 1. Crea el registro en `historial_traslados`.
   * 2. Actualiza el `apiarioId` en `colmenas`.
   * @param dto Datos del traslado a registrar.
   */
  public async trasladarColmena(dto: RegistrarTrasladoDTO): Promise<void> {
    const userId = this.getUserIdOrThrow();
    if (dto.apiarioOrigenId === dto.apiarioDestinoId) {
      throw new Error("El apiario de destino debe ser diferente al de origen.");
    }
    await this.validarApiarioDestino(dto.apiarioDestinoId);

    // Leer la colmena para obtener el número
    const colmenaRef = doc(this.firestore, COLLECTIONS.COLMENAS, dto.colmenaId);
    const colmenaSnap = await getDoc(colmenaRef);
    if (!colmenaSnap.exists()) {
      throw new Error("La colmena no existe.");
    }
    const colmenaData = colmenaSnap.data() as Colmena;
    if (colmenaData.apiarioId !== dto.apiarioOrigenId) {
      throw new Error("El apiario de origen no coincide con la ubicación actual de la colmena.");
    }
    this.validarColmenaActiva(colmenaData, colmenaSnap.id);

    const batch = writeBatch(this.firestore);

    // 1. Referencia y datos del nuevo registro en 'historial_traslados'
    const trasladoRef = doc(collection(this.firestore, COLLECTIONS.HISTORIAL_TRASLADOS));
    batch.set(trasladoRef, {
      userId,
      colmenaId: dto.colmenaId,
      numeroColmena: colmenaData.numeroColmena,
      apiarioOrigenId: dto.apiarioOrigenId,
      apiarioDestinoId: dto.apiarioDestinoId,
      fecha: dto.fecha,
      motivo: dto.motivo,
      notas: dto.notas || '',
      createdAtLocal: new Date().toISOString()
    });

    // 2. Referencia y actualización de ubicación en 'colmenas'
    batch.update(colmenaRef, {
      apiarioId: dto.apiarioDestinoId,
      updatedAtLocal: new Date().toISOString()
    });

    // 3. Confirmación atómica en lote
    await batch.commit();
  }

  /**
   * Ejecuta un traslado atómico de múltiples colmenas a un mismo apiario de destino.
   * En una sola operación `writeBatch`:
   * 1. Crea los registros en `historial_traslados` para cada colmena.
   * 2. Actualiza el `apiarioId` en `colmenas` para cada colmena.
   * @param dto Datos del traslado en lote.
   */
  public async trasladarColmenas(dto: RegistrarTrasladoBatchDTO): Promise<void> {
    const userId = this.getUserIdOrThrow();
    if (dto.colmenas.length === 0) {
      throw new Error("No hay colmenas para trasladar.");
    }
    await this.validarApiarioDestino(dto.apiarioDestinoId);

    // Validar y leer todas las colmenas antes del batch
    const colmenasData: Array<{ id: string; numeroColmena: string; apiarioOrigenId: string }> = [];
    for (const c of dto.colmenas) {
      const colmenaRef = doc(this.firestore, COLLECTIONS.COLMENAS, c.colmenaId);
      const colmenaSnap = await getDoc(colmenaRef);
      if (!colmenaSnap.exists()) {
        throw new Error(`La colmena ${c.colmenaId} no existe.`);
      }
      const colmenaData = colmenaSnap.data() as Colmena;
      if (colmenaData.apiarioId !== c.apiarioOrigenId) {
        throw new Error(`El apiario de origen no coincide con la ubicación actual de la colmena ${colmenaData.numeroColmena}.`);
      }
      if (colmenaData.apiarioId === dto.apiarioDestinoId) {
        throw new Error(`La colmena ${colmenaData.numeroColmena} ya se encuentra en el apiario de destino.`);
      }
      this.validarColmenaActiva(colmenaData, colmenaSnap.id);
      colmenasData.push({
        id: c.colmenaId,
        numeroColmena: colmenaData.numeroColmena,
        apiarioOrigenId: c.apiarioOrigenId,
      });
    }

    const batch = writeBatch(this.firestore);

    for (const c of colmenasData) {
      // 1. Registro en 'historial_traslados'
      const trasladoRef = doc(collection(this.firestore, COLLECTIONS.HISTORIAL_TRASLADOS));
      batch.set(trasladoRef, {
        userId,
        colmenaId: c.id,
        numeroColmena: c.numeroColmena,
        apiarioOrigenId: c.apiarioOrigenId,
        apiarioDestinoId: dto.apiarioDestinoId,
        fecha: dto.fecha,
        motivo: dto.motivo,
        notas: dto.notas || '',
        createdAtLocal: new Date().toISOString()
      });

      // 2. Actualización de ubicación en 'colmenas'
      batch.update(doc(this.firestore, COLLECTIONS.COLMENAS, c.id), {
        apiarioId: dto.apiarioDestinoId,
        updatedAtLocal: new Date().toISOString()
      });
    }

    // 3. Confirmación atómica en lote
    await batch.commit();
  }
}

export const trasladoService = new TrasladoService();