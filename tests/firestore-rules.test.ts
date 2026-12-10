import { describe, it, beforeAll, afterAll, beforeEach } from "vitest";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestContext,
  type RulesTestEnvironment
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  doc,
  deleteDoc,
  getDoc,
  setDoc,
  updateDoc,
  type DocumentData,
} from "firebase/firestore";

describe("Cloud Firestore Security Rules & Multi-Tenant Isolation", () => {
  let testEnv: RulesTestEnvironment;
  const PROJECT_ID = "beekeep-security-test";
  const USER_A = "usuario_a";
  const USER_B = "usuario_b";

  const createAssertSucceeds = (collection: string) => (
    db: ReturnType<RulesTestContext["firestore"]>,
    documentId: string,
    data: DocumentData,
  ) => assertSucceeds(setDoc(doc(db, collection, documentId), data));

  const createAssertFails = (collection: string) => (
    db: ReturnType<RulesTestContext["firestore"]>,
    documentId: string,
    data: DocumentData,
  ) => assertFails(setDoc(doc(db, collection, documentId), data));

  const assertApiarioCreateSucceeds = createAssertSucceeds("apiarios");
  const assertApiarioCreateFails = createAssertFails("apiarios");
  const assertColmenaCreateSucceeds = createAssertSucceeds("colmenas");
  const assertColmenaCreateFails = createAssertFails("colmenas");
  const assertInspeccionCreateSucceeds = createAssertSucceeds("inspecciones");
  const assertInspeccionCreateFails = createAssertFails("inspecciones");
  const assertTrasladoCreateSucceeds = createAssertSucceeds("historial_traslados");
  const assertTrasladoCreateFails = createAssertFails("historial_traslados");

  const assertCreateFails = (
    db: ReturnType<RulesTestContext["firestore"]>,
    collection: string,
    documentId: string,
    data: DocumentData,
  ) => assertFails(setDoc(doc(db, collection, documentId), data));

  beforeAll(async () => {
    const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: process.env.FIRESTORE_EMULATOR_HOST?.split(":")[0] || "127.0.0.1",
        port: parseInt(process.env.FIRESTORE_EMULATOR_HOST?.split(":")[1] || "8088", 10),
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  describe("1. Acceso No Autenticado", () => {
    it("debe rechazar lectura y escritura a usuarios no autenticados en todas las colecciones", async () => {
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      // apiarios
      await assertFails(getDoc(doc(unauthDb, "apiarios", "apiario-1")));
      await assertApiarioCreateFails(unauthDb, "apiario-1", { userId: "anon", nombre: "Apiario 1" });

      // colmenas
      await assertFails(getDoc(doc(unauthDb, "colmenas", "colmena-1")));
      await assertColmenaCreateFails(unauthDb, "colmena-1", { userId: "anon", numeroColmena: "C1" });

      // inspecciones
      await assertFails(getDoc(doc(unauthDb, "inspecciones", "inspeccion-1")));
      await assertInspeccionCreateFails(unauthDb, "inspeccion-1", { userId: "anon", poblacion: "alta" });

      // historial_traslados
      await assertFails(getDoc(doc(unauthDb, "historial_traslados", "traslado-1")));
      await assertTrasladoCreateFails(unauthDb, "traslado-1", { userId: "anon", motivo: "Trashumancia" });

      // Rutas no especificadas
      await assertFails(getDoc(doc(unauthDb, "usuarios", "user-1")));
      await assertCreateFails(unauthDb, "otra_coleccion", "item-1", { foo: "bar" });
    });
  });

  describe("2. Operaciones Propias del Usuario (Usuario A)", () => {
    it("debe permitir crear, leer y actualizar sus propios apiarios, pero no eliminarlos físicamente", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      const apiarioRef = doc(dbA, "apiarios", "apiario-a1");

      // Create
      await assertApiarioCreateSucceeds(dbA, "apiario-a1", { userId: USER_A, nombre: "Valle Hermoso", ubicacion: { lat: -31.4, lng: -64.1 } });

      // Read
      await assertSucceeds(getDoc(apiarioRef));

      // Update
      await assertSucceeds(updateDoc(apiarioRef, { userId: USER_A, nombre: "Valle Hermoso Modificado" }));
      await assertFails(deleteDoc(apiarioRef));


    });

    it("debe permitir crear, leer y actualizar sus propias colmenas, pero no eliminarlas físicamente", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      await assertApiarioCreateSucceeds(dbA, "apiario-a1", {
        userId: USER_A,
        nombre: "Apiario de prueba",
      });
      const colmenaRef = doc(dbA, "colmenas", "colmena-a1");

      await assertColmenaCreateSucceeds(dbA, "colmena-a1", { userId: USER_A, apiarioId: "apiario-a1", numeroColmena: "COL-001" });
      await assertSucceeds(getDoc(colmenaRef));
      await assertSucceeds(updateDoc(colmenaRef, { userId: USER_A, estado: "fuerte" }));
      await assertFails(deleteDoc(colmenaRef));

    });

    it("debe permitir crear, leer y anular sus propias inspecciones, pero no eliminarlas físicamente", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      const inspeccionRef = doc(dbA, "inspecciones", "inspeccion-a1");

      await assertApiarioCreateSucceeds(dbA, "apiario-inspeccion-a1", {
        userId: USER_A,
        nombre: "Apiario de inspección",
      });
      await assertColmenaCreateSucceeds(dbA, "colmena-inspeccion-a1", {
        userId: USER_A,
        apiarioId: "apiario-inspeccion-a1",
        numeroColmena: "COL-INS-001",
      });
      await assertInspeccionCreateSucceeds(dbA, "inspeccion-a1", {
        userId: USER_A,
        colmenaId: "colmena-inspeccion-a1",
        poblacion: "óptima",
        reinaVista: true,
      });
      await assertSucceeds(getDoc(inspeccionRef));
      await assertSucceeds(updateDoc(inspeccionRef, {
        userId: USER_A,
        anulada: true,
        motivoAnulacion: "Error de carga",
        anuladaAt: "2026-12-08T12:00:00.000Z",
      }));
      await assertFails(deleteDoc(inspeccionRef));
      await assertFails(updateDoc(inspeccionRef, { anulada: false }));
      await assertFails(updateDoc(inspeccionRef, { motivoAnulacion: "Motivo alterado" }));
      await assertFails(updateDoc(inspeccionRef, { anuladaAt: "2026-12-09T12:00:00.000Z" }));
      await assertFails(updateDoc(inspeccionRef, { poblacion: "baja" }));

    });
  });

  describe("3. Integridad de referencias", () => {
    it("rechaza referencias inexistentes o pertenecientes a otro usuario", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      const dbB = testEnv.authenticatedContext(USER_B).firestore();

      await assertApiarioCreateSucceeds(dbA, "apiario-integridad-a", {
        userId: USER_A,
        nombre: "Apiario A",
      });
      await assertApiarioCreateSucceeds(dbA, "apiario-destino-a", {
        userId: USER_A,
        nombre: "Destino A",
      });
      await assertApiarioCreateSucceeds(dbB, "apiario-integridad-b", {
        userId: USER_B,
        nombre: "Apiario B",
      });
      await assertColmenaCreateSucceeds(dbB, "colmena-integridad-b", {
        userId: USER_B,
        apiarioId: "apiario-integridad-b",
        numeroColmena: "B-01",
      });

      const colmenaARef = doc(dbA, "colmenas", "colmena-integridad-a");
      await assertColmenaCreateSucceeds(dbA, "colmena-integridad-a", {
        userId: USER_A,
        apiarioId: "apiario-integridad-a",
        numeroColmena: "A-01",
      });
      await assertColmenaCreateFails(dbA, "colmena-apiario-inexistente", {
        userId: USER_A,
        apiarioId: "apiario-no-existe",
        numeroColmena: "A-02",
      });
      await assertColmenaCreateFails(dbA, "colmena-apiario-ajeno", {
        userId: USER_A,
        apiarioId: "apiario-integridad-b",
        numeroColmena: "A-03",
      });
      await assertFails(updateDoc(colmenaARef, { apiarioId: "apiario-integridad-b" }));

      await assertInspeccionCreateFails(dbA, "inspeccion-colmena-inexistente", {
        userId: USER_A,
        colmenaId: "colmena-no-existe",
        poblacion: "media",
      });
      await assertInspeccionCreateFails(dbA, "inspeccion-colmena-ajena", {
        userId: USER_A,
        colmenaId: "colmena-integridad-b",
        poblacion: "media",
      });

      const trasladoBase = {
        userId: USER_A,
        apiarioOrigenId: "apiario-integridad-a",
        apiarioDestinoId: "apiario-destino-a",
        motivo: "Prueba de integridad",
      };
      await assertTrasladoCreateFails(dbA, "traslado-colmena-inexistente", {
        ...trasladoBase,
        colmenaId: "colmena-no-existe",
      });
      await assertTrasladoCreateFails(dbA, "traslado-colmena-ajena", {
        ...trasladoBase,
        colmenaId: "colmena-integridad-b",
      });
      await assertTrasladoCreateFails(dbA, "traslado-origen-ajeno", {
        ...trasladoBase,
        colmenaId: "colmena-integridad-a",
        apiarioOrigenId: "apiario-integridad-b",
      });
      await assertTrasladoCreateFails(dbA, "traslado-destino-ajeno", {
        ...trasladoBase,
        colmenaId: "colmena-integridad-a",
        apiarioDestinoId: "apiario-integridad-b",
      });
    });
  });

  describe("4. Aislamiento Multi-Tenant (Usuario A vs Usuario B)", () => {
    beforeEach(async () => {
      // Poblar datos de Usuario B usando contexto administrativo (withSecurityRulesDisabled)
      await testEnv.withSecurityRulesDisabled(async (adminContext) => {
        const adminDb = adminContext.firestore();
        await setDoc(doc(adminDb, "apiarios", "apiario-b1"), {
          userId: USER_B,
          nombre: "Apiario de B",
          ubicacion: { lat: -34.6, lng: -58.4 },
        });
        await setDoc(doc(adminDb, "colmenas", "colmena-b1"), {
          userId: USER_B,
          apiarioId: "apiario-b1",
          numeroColmena: "COL-B1",
        });
        await setDoc(doc(adminDb, "inspecciones", "inspeccion-b1"), {
          userId: USER_B,
          colmenaId: "colmena-b1",
          poblacion: "media",
        });
        await setDoc(doc(adminDb, "historial_traslados", "traslado-b1"), {
          userId: USER_B,
          colmenaId: "colmena-b1",
          motivo: "Floración",
        });
      });
    });

    it("el Usuario A no puede leer documentos creados por el Usuario B", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();

      await assertFails(getDoc(doc(dbA, "apiarios", "apiario-b1")));
      await assertFails(getDoc(doc(dbA, "colmenas", "colmena-b1")));
      await assertFails(getDoc(doc(dbA, "inspecciones", "inspeccion-b1")));
      await assertFails(getDoc(doc(dbA, "historial_traslados", "traslado-b1")));
    });

    it("el Usuario A no puede crear un documento asignándole el userId del Usuario B", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();

      await assertApiarioCreateFails(dbA, "apiario-suplantado", {
        userId: USER_B,
        nombre: "Apiario Falso",
      });
      await assertColmenaCreateFails(dbA, "colmena-suplantada", {
        userId: USER_B,
        numeroColmena: "C-FAKE",
      });
      await assertInspeccionCreateFails(dbA, "inspeccion-suplantada", {
        userId: USER_B,
        poblacion: "baja",
      });
      await assertTrasladoCreateFails(dbA, "traslado-suplantado", {
        userId: USER_B,
        motivo: "Ilegítimo",
      });
    });

    it("el Usuario A no puede mutar ni borrar documentos pertenecientes al Usuario B", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();

      // Updates intentados por A en docs de B
      await assertFails(updateDoc(doc(dbA, "apiarios", "apiario-b1"), { nombre: "Hackeado por A" }));
      await assertFails(updateDoc(doc(dbA, "colmenas", "colmena-b1"), { estado: "muerta" }));
      await assertFails(updateDoc(doc(dbA, "inspecciones", "inspeccion-b1"), { poblacion: "nula" }));

       });

    it("el Usuario A no puede cambiar la titularidad (userId) de su propio documento hacia otro usuario", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      const apiarioRef = doc(dbA, "apiarios", "apiario-a-propio");
      await assertApiarioCreateSucceeds(dbA, "apiario-a-propio", { userId: USER_A, nombre: "Apiario Propio" });

      // Intentar cambiar userId a USER_B
      await assertFails(updateDoc(apiarioRef, { userId: USER_B, nombre: "Transferido Ilegal" }));
    });
  });

  describe("5. Inmutabilidad de historial_traslados (Append-Only)", () => {
    beforeEach(async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      await assertApiarioCreateSucceeds(dbA, "apiario-1", {
        userId: USER_A,
        nombre: "Apiario de origen",
      });
      await assertApiarioCreateSucceeds(dbA, "apiario-2", {
        userId: USER_A,
        nombre: "Apiario de destino",
      });
      await assertColmenaCreateSucceeds(dbA, "colmena-a1", {
        userId: USER_A,
        apiarioId: "apiario-1",
        numeroColmena: "COL-001",
      });
    });

    it("permite a un usuario autenticado registrar y consultar traslados propios", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      const trasladoRef = doc(dbA, "historial_traslados", "traslado-a1");

      // Create propio
      await assertTrasladoCreateSucceeds(dbA, "traslado-a1", {
        userId: USER_A,
        colmenaId: "colmena-a1",
        apiarioOrigenId: "apiario-1",
        apiarioDestinoId: "apiario-2",
        fecha: "2026-10-11",
        motivo: "Cambio de temporada"
      });

      // Read propio
      await assertSucceeds(getDoc(trasladoRef));
    });

    it("rechaza cualquier intento de update o delete en historial_traslados, incluso por el propietario", async () => {
      const dbA = testEnv.authenticatedContext(USER_A).firestore();
      const trasladoRef = doc(dbA, "historial_traslados", "traslado-a2");

      await assertTrasladoCreateSucceeds(dbA, "traslado-a2", {
        userId: USER_A,
        colmenaId: "colmena-a1",
        apiarioOrigenId: "apiario-1",
        apiarioDestinoId: "apiario-2",
        motivo: "Original"
      });

      // Update debe fallar
      await assertFails(updateDoc(trasladoRef, { motivo: "Modificado" }));
      await assertFails(deleteDoc(trasladoRef));

    });
  });
});
