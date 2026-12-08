// tests/inspeccion-offline.spec.ts
import { test, expect } from "./fixtures";

test("inspección registrada offline sobrevive a recarga y sincroniza una sola vez al reconectar", async ({
                                                                                                             page,
                                                                                                             context,
                                                                                                         }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // 1. Esperar estado inicial sincronizado
    await expect(page.getByText(/colmena.*c-01/i)).toBeVisible();

    // 2. Pasar a modo offline
    await context.setOffline(true);

    // 3. Registrar una inspección estando offline
    await page.getByRole("button", { name: /nueva inspección/i }).click();
    await page.getByWaInput("poblacion-input").fill("alta");
    await page.getByRole("button", { name: /guardar/i }).click();

    const inspeccionItem = page.locator('[data-testid="inspeccion-item"]').filter({ hasText: "alta" });
    await expect(inspeccionItem).toHaveCount(1);
    await expect(inspeccionItem.first()).toBeVisible();

    // 4. Recargar la página TODAVÍA OFFLINE y comprobar que persiste desde IndexedDB
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
        page.locator('[data-testid="inspeccion-item"]').filter({ hasText: "alta" })
    ).toHaveCount(1);

    // 5. Volver a estar online y esperar que desaparezca el indicador de pendiente
    await context.setOffline(false);
    await expect(page.getByText(/pendiente|sin sincronizar/i)).toHaveCount(0, {
        timeout: 15_000,
    });

    // 6. Recargar nuevamente online y verificar que el ítem sigue apareciendo UNA sola vez
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
        page.locator('[data-testid="inspeccion-item"]').filter({ hasText: "alta" })
    ).toHaveCount(1);
});