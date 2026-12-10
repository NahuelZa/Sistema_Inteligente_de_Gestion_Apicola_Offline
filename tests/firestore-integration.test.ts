import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import {
    initializeTestEnvironment,
    assertFails,
    assertSucceeds,
    type RulesTestEnvironment,
    type RulesTestContext,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    setDoc,
    where,
    writeBatch,
} from "firebase/firestore";
import { COLLECTIONS } from "../src/constants";

describe("Traslado atómico: colmena + historial en el mismo lote", () => {
    let testEnv: RulesTestEnvironment;
    const USER_A = "usuario_a";
    const USER_B = "usuario_b";

    beforeAll(async () => {
        const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
        testEnv = await initializeTestEnvironment({
            projectId: "beekeep-batch-test",
            firestore: {
                rules,
                host: "127.0.0.1",
                port: 8088,
            },
        });
    });

    beforeEach(async () => {
        await testEnv.clearFirestore();
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            const db = ctx.firestore();
            await setDoc(doc(db, COLLECTIONS.APIARIOS, "apiario-origen"), {
                userId: USER_A,
                nombre: "Origen",
                ubicacion: { lat: -31.4, lng: -64.1 },
            });
            await setDoc(doc(db, COLLECTIONS.APIARIOS, "apiario-destino"), {
                userId: USER_A,
                nombre: "Destino",
                ubicacion: { lat: -31.5, lng: -64.2 },
            });
            await setDoc(doc(db, COLLECTIONS.APIARIOS, "apiario-ajeno"), {
                userId: USER_B,
                nombre: "Ajeno",
                ubicacion: { lat: -31.6, lng: -64.3 },
            });
            await setDoc(doc(db, COLLECTIONS.COLMENAS, "colmena-1"), {
                userId: USER_A,
                apiarioId: "apiario-origen",
                numeroColmena: "C-01",
            });
        });
    });

    afterAll(async () => {
        if (testEnv) await testEnv.cleanup();
    });

    it("persiste juntos el cambio de apiario de la colmena y el registro de traslado en un mismo batch", async () => {
        const dbA = testEnv.authenticatedContext(USER_A).firestore();
        const batch = writeBatch(dbA);

        const colmenaRef = doc(dbA, COLLECTIONS.COLMENAS, "colmena-1");
        const trasladoRef = doc(collection(dbA, COLLECTIONS.HISTORIAL_TRASLADOS));

        batch.update(colmenaRef, { apiarioId: "apiario-destino" });
        batch.set(trasladoRef, {
            userId: USER_A,
            colmenaId: "colmena-1",
            apiarioOrigenId: "apiario-origen",
            apiarioDestinoId: "apiario-destino",
            fecha: "2026-12-08",
        });

        await assertSucceeds(batch.commit());

        const colmenaSnap = await getDoc(colmenaRef);
        const trasladoSnap = await getDoc(trasladoRef);
        expect(colmenaSnap.data()?.apiarioId).toBe("apiario-destino");
        expect(trasladoSnap.exists()).toBe(true);
    });

    it("revierte todo el lote si el destino pertenece a otro usuario o no existe", async () => {
        const dbA = testEnv.authenticatedContext(USER_A).firestore();
        const batch = writeBatch(dbA);

        const colmenaRef = doc(dbA, COLLECTIONS.COLMENAS, "colmena-1");
        const trasladoRef = doc(collection(dbA, COLLECTIONS.HISTORIAL_TRASLADOS));

        batch.update(colmenaRef, { apiarioId: "apiario-ajeno" });
        batch.set(trasladoRef, {
            userId: USER_A,
            colmenaId: "colmena-1",
            apiarioOrigenId: "apiario-origen",
            apiarioDestinoId: "apiario-ajeno",
            fecha: "2026-12-08",
        });

        await assertFails(batch.commit());

        const colmenaSnap = await getDoc(colmenaRef);
        expect(colmenaSnap.data()?.apiarioId).toBe("apiario-origen");

        const trasladosSnap = await getDocs(
            query(
                collection(dbA, COLLECTIONS.HISTORIAL_TRASLADOS),
                where("colmenaId", "==", "colmena-1"),
                where("userId", "==", USER_A)
            )
        );
        expect(trasladosSnap.empty).toBe(true);
    });
});

describe("ApiarioService - Inactivar con colmenas activas (emulator)", () => {
    let testEnv: RulesTestEnvironment;
    let authenticatedDb: ReturnType<RulesTestContext["firestore"]>;

    const testUserId = "user-integration-test";

    beforeAll(async () => {
        const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
        testEnv = await initializeTestEnvironment({
            projectId: "beekeep-integration-test",
            firestore: {
                rules,
                host: "127.0.0.1",
                port: 8088,
            },
        });

        authenticatedDb = testEnv.authenticatedContext(testUserId).firestore();

        vi.stubEnv("VITE_FIREBASE_API_KEY", "integration-test-api-key");
        const { FirestoreService, authService } = await import("../src/services");

        for (const service of FirestoreService.getInstances()) {
            (service as any).firestore = authenticatedDb;
        }

        vi.spyOn(authService, "getCurrentUserId").mockReturnValue(testUserId);
    });

    beforeEach(async () => {
        await testEnv.clearFirestore();
    });

    afterAll(async () => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
        if (testEnv) {
            await testEnv.cleanup();
        }
    });

    it("no debe permitir archivar un apiario si aún tiene colmenas activas", async () => {
        const { apiarioService, colmenaService } = await import("../src/services");
        const apiarioId = await apiarioService.create({
            nombre: "Apiario Test",
            ubicacion: { lat: -31.4, lng: -64.1 },
            notas: "",
            estado: "activo",
        } as any);

        await colmenaService.create({
            apiarioId,
            numeroColmena: "C-001",
            fechaAlta: "2024-01-01",
            estado: "activo",
        } as any);

        await expect(
            apiarioService.inactivar(apiarioId)
        ).rejects.toThrow("No se puede archivar el apiario mientras tenga colmenas activas.");
    });

    it("debe permitir archivar un apiario si no tiene colmenas activas", async () => {
        const { apiarioService } = await import("../src/services");
        const apiarioId = await apiarioService.create({
            nombre: "Apiario Vacío",
            ubicacion: { lat: -31.5, lng: -64.2 },
            notas: "",
            estado: "activo",
        } as any);

        await expect(
            apiarioService.inactivar(apiarioId)
        ).resolves.toBeUndefined();
    });

    it("no debe permitir archivar un apiario si tiene al menos una colmena activa entre varias", async () => {
        const { apiarioService, colmenaService } = await import("../src/services");
        const apiario1Id = await apiarioService.create({
            nombre: "Apiario Uno",
            ubicacion: { lat: -31.4, lng: -64.1 },
            notas: "",
            estado: "activo",
        } as any);

        const apiario2Id = await apiarioService.create({
            nombre: "Apiario Dos",
            ubicacion: { lat: -31.5, lng: -64.2 },
            notas: "",
            estado: "activo",
        } as any);

        await colmenaService.create({
            apiarioId: apiario2Id,
            numeroColmena: "C-001",
            fechaAlta: "2024-01-01",
            estado: "activo",
        } as any);

        await colmenaService.create({
            apiarioId: apiario1Id,
            numeroColmena: "C-002",
            fechaAlta: "2024-02-01",
            estado: "activo",
        } as any);

        await expect(
            apiarioService.inactivar(apiario1Id)
        ).rejects.toThrow("No se puede archivar el apiario mientras tenga colmenas activas.");

        await expect(
            apiarioService.inactivar(apiario2Id)
        ).rejects.toThrow("No se puede archivar el apiario mientras tenga colmenas activas.");
    });

    it("debe permitir archivar un apiario después de inactivar sus colmenas", async () => {
        const { apiarioService, colmenaService } = await import("../src/services");
        const apiarioId = await apiarioService.create({
            nombre: "Apiario Con Colmena Inactiva",
            ubicacion: { lat: -31.6, lng: -64.3 },
            notas: "",
            estado: "activo",
        } as any);

        const colmenaId = await colmenaService.create({
            apiarioId,
            numeroColmena: "C-003",
            fechaAlta: "2024-03-01",
            estado: "activo",
        } as any);

        await colmenaService.inactivar(colmenaId);

        await expect(
            apiarioService.inactivar(apiarioId)
        ).resolves.toBeUndefined();
    });
});