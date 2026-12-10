import { test, expect } from "./fixtures";

test("inspección registrada offline sobrevive a recarga y sincroniza una sola vez al reconectar", async ({
    page,
    context,
}) => {
    test.setTimeout(90_000);

    const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const apiarioNombre = `Apiario offline ${uniqueId}`;
    const numeroColmena = `OFF-${uniqueId}`;
    const notaInspeccion = `inspeccion-offline-${uniqueId}`;

    // Crear una cuenta y los datos necesarios para inspeccionar una colmena.
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("auth-toggle-mode")).toBeVisible();
    await page.getByTestId("auth-toggle-mode").click();
    await page.getByWaInput("auth-email").fill(`offline-${uniqueId}@example.com`);
    await page.getByWaInput("auth-password").fill("password123");
    await page.getByTestId("auth-submit-btn").click();
    await expect(page.getByTestId("inicio-view")).toBeVisible({ timeout: 15_000 });

    await page.getByTestId("nav-apiarios").click();
    await page.toHaveURLPath("/apiarios");
    await page.getByTestId("btn-nuevo-apiario").click();
    await page.toHaveURLPath("/apiario");
    await page.getByWaInput("apiario-nombre").fill(apiarioNombre);
    await page.getByWaInput("apiario-lat").fill("-31.4201");
    await page.getByWaInput("apiario-lng").fill("-64.1888");
    await page.getByTestId("apiario-descripcion").locator("textarea").fill("Preparación de test offline");
    await page.getByTestId("apiario-submit-btn").click();
    await expect(page.getByTestId("apiario-feedback")).toContainText(/guardad[oa]/i);
    await page.getByTestId("apiario-cancel-btn").click();
    await page.toHaveURLPath("/apiarios");

    await page.getByTestId("nav-colmenas").click();
    await page.toHaveURLPath("/colmenas");
    await page.getByTestId("btn-nueva-colmena").click();
    await page.toHaveURLPath("/colmena");
    await page.getByTestId("colmena-apiario").click();
    await page.getByRole("option", { name: apiarioNombre }).click();
    await page.getByWaInput("colmena-numero").fill(numeroColmena);
    await page.getByTestId("colmena-notas").locator("textarea").fill("Preparación de test offline");
    await page.getByTestId("colmena-submit-btn").click();
    await expect(page.getByTestId("colmena-feedback")).toContainText(/guardad[oa]/i);
    await page.getByTestId("colmena-cancel-btn").click();
    await page.toHaveURLPath("/colmenas");
    await expect(page.getByTestId("card-colmena").filter({ hasText: numeroColmena })).toBeVisible();

    await page.getByTestId("nav-inspecciones").click();
    await page.toHaveURLPath("/inspecciones");
    await page.getByTestId("btn-nueva-inspeccion").click();
    await page.toHaveURLPath("/inspeccion");
    await page.getByTestId("inspeccion-colmena").click();
    await page.getByRole("option", { name: `${numeroColmena} (${apiarioNombre})` }).click();
    await page.getByTestId("inspeccion-poblacion").getByRole("radio", { name: "Alta (Fuerte)" }).click();
    await page.getByTestId("inspeccion-notas").locator("textarea").fill(notaInspeccion);

    // La colmena ya está cargada y sincronizada; pasar a modo offline.
    await context.setOffline(true);

    // Registrar la inspección y comprobar que queda en la cola local.
    await page.getByTestId("inspeccion-submit-btn").click();
    await expect(page.getByTestId("inspeccion-feedback")).toContainText(/guardado localmente/i, {
        timeout: 10_000,
    });
    await page.getByTestId("inspeccion-cancel-btn").click();
    await page.toHaveURLPath("/inspecciones");

    const inspeccionCard = page.locator("inspeccion-card").filter({ hasText: notaInspeccion });
    await expect(inspeccionCard).toHaveCount(1);
    await expect(inspeccionCard).toContainText("Población: alta");
    await page.getByTestId("sync-popover-trigger").click();
    await expect(page.locator("#sync-pending-badge")).toBeVisible({ timeout: 10_000 });

    // Recargar todavía offline y comprobar que Firestore conserva el documento local.
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("nav-inspecciones")).toBeVisible({ timeout: 15_000 });
    const inspeccionTrasRecarga = page.locator("inspeccion-card").filter({ hasText: notaInspeccion });
    await expect(inspeccionTrasRecarga).toHaveCount(1, { timeout: 15_000 });
    await page.getByTestId("sync-popover-trigger").click();
    await expect(page.locator("#sync-status")).toContainText(/sin conexión/i);
    await expect(page.locator("#sync-pending-badge")).toBeVisible({ timeout: 10_000 });

    // Reconectar y esperar a que Firestore confirme la escritura pendiente.
    await context.setOffline(false);
    await expect(page.locator("#sync-pending-badge")).toHaveCount(0, {
        timeout: 30_000,
    });

    // Verificar tras otra recarga que el registro sincronizado sigue existiendo una sola vez.
    await page.reload({ waitUntil: "domcontentloaded" });
    const inspeccionSincronizada = page.locator("inspeccion-card").filter({ hasText: notaInspeccion });
    await expect(inspeccionSincronizada).toHaveCount(1);
    await expect(inspeccionSincronizada.locator("document-sync-status")).not.toContainText("No sincronizado");
});