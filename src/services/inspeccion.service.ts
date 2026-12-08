import {FirestoreService} from "./FirestoreService";
import type {Inspeccion} from "../models";
import {InspeccionModel, ModeloBase} from "../models";
import {COLLECTIONS} from "../constants";
import {doc, getDoc, type DocumentData} from "firebase/firestore";

/**
 * Servicio para gestión y persistencia de inspecciones de colmenas.
 * Sigue el patrón Append-Only: cada inspección es un registro histórico nuevo e inmutable con UUID local.
 */
export class InspeccionService extends FirestoreService<Inspeccion> {
    constructor() {
        super(COLLECTIONS.INSPECCIONES);
    }

    protected createModel(raw: Inspeccion & { id: string }): ModeloBase {
        return new InspeccionModel(raw);
    }

    protected override async validarReferencias(data: DocumentData, userId: string): Promise<void> {
        const colmenaId = data.colmenaId;
        if (!colmenaId || typeof colmenaId !== "string") {
            throw new Error("La inspección debe indicar una colmenaId válida.");
        }

        const colmenaSnap = await getDoc(doc(this.firestore, "colmenas", colmenaId));
        if (!colmenaSnap.exists()) {
            throw new Error(`La colmena "${colmenaId}" no existe.`);
        }
        if (colmenaSnap.data()?.userId !== userId) {
            throw new Error("La colmena indicada no pertenece al usuario autenticado.");
        }
    }

    /**
     * Anula una inspección marcándola como anulada sin borrarla físicamente (soft-delete).
     * Preserva la trazabilidad histórica del registro sanitario.
     * @param id Identificador de la inspección a anular.
     * @param motivo Motivo de la anulación.
     */
    public async anularInspeccion(id: string, motivo: string): Promise<void> {
        await this.update(id, {
            anulada: true,
            motivoAnulacion: motivo,
            anuladaAt: new Date().toISOString(),
        });
    }
}

export const inspeccionService = new InspeccionService();
