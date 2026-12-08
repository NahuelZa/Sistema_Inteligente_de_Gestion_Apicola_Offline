import { FirestoreService } from "./FirestoreService";
import { doc, getDoc, type DocumentData } from "firebase/firestore";
import { type Colmena, ColmenaModel, ModeloBase, EstadoModelo } from "../models";
import { COLLECTIONS } from "../constants";

export class ColmenaService extends FirestoreService<Colmena> {
  constructor() {
    super(COLLECTIONS.COLMENAS);
  }

  protected createModel(raw: Colmena & { id: string }): ModeloBase {
    return new ColmenaModel(raw);
  }
    protected override async validarReferencias(data: DocumentData, userId: string): Promise<void> {
        const apiarioId = data.apiarioId;

        if (!apiarioId || typeof apiarioId !== "string" || apiarioId.trim() === "") {
            throw new Error("La colmena debe tener un apiarioId válido.");
        }

        const apiarioSnap = await getDoc(doc(this.firestore, COLLECTIONS.APIARIOS, apiarioId));

        if (!apiarioSnap.exists()) {
            throw new Error(`No se puede crear la colmena: el apiario "${apiarioId}" no existe.`);
        }

        if (apiarioSnap.data()?.userId !== userId) {
            throw new Error("No se puede crear la colmena: el apiario indicado no pertenece al usuario actual.");
        }
    }

  /**
   * Inactiva una colmena sin borrarla físicamente (soft-delete).
   * Preserva el historial de inspecciones asociadas.
   * @param id Identificador de la colmena a inactivar.
   */
  public async inactivar(id: string): Promise<void> {
    await this.update(id, { estado: EstadoModelo.INACTIVO });
  }

  /**
   * Reactiva una colmena previamente inactivada.
   * @param id Identificador de la colmena a reactivar.
   */
  public async reactivar(id: string): Promise<void> {
    await this.update(id, { estado: EstadoModelo.ACTIVO });
  }
}

export const colmenaService = new ColmenaService();
