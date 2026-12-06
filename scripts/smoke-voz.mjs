// Uso: BASE_URL=https://tu-app.vercel.app TOKEN=<token de Firebase> node scripts/smoke-voz.mjs
// Sin TOKEN solo se prueban los rechazos (401/405).
const base = process.env.BASE_URL;
const token = process.env.TOKEN;
if (!base) {
    console.error("Falta BASE_URL");
    process.exit(1);
}

const url = `${base}/api/interpretar-nota`;
let fallos = 0;

async function probar(nombre, init, estadoEsperado, verificar) {
    const r = await fetch(url, init);
    const texto = await r.text();
    let cuerpo;
    try { cuerpo = JSON.parse(texto); } catch { cuerpo = texto; }
    const ok = r.status === estadoEsperado && (!verificar || verificar(cuerpo));
    console.log(`${ok ? "OK " : "FALLA"} ${nombre} -> ${r.status}`);
    if (!ok) { fallos++; console.log(JSON.stringify(cuerpo, null, 2)); }
    return cuerpo;
}

const hoy = new Date().toLocaleDateString("sv-SE");
const nota = {
    texto: "Hoy revisé la colmena COL-014 del apiario Norte. Población alta, vi la reina, hay varroa. Estado de alerta.",
    hoy,
    apiarios: [{ ref: "A1", nombre: "Norte" }],
    colmenas: [{ ref: "C1", numero: "COL-014", apiario: "A1" }],
};
const json = { "Content-Type": "application/json" };

await probar("GET no permitido", { method: "GET" }, 405);
await probar("POST sin token", { method: "POST", headers: json, body: JSON.stringify(nota) }, 401);
await probar("POST con token inválido",
    { method: "POST", headers: { ...json, Authorization: "Bearer abc.def.ghi" }, body: JSON.stringify(nota) }, 401);

if (token) {
    const cuerpo = await probar("POST con sesión válida",
        { method: "POST", headers: { ...json, Authorization: `Bearer ${token}` }, body: JSON.stringify(nota) },
        200, (c) => c.ok === true && Array.isArray(c.resultado?.acciones));
    console.log("Respuesta de la IA:\n", JSON.stringify(cuerpo?.resultado, null, 2));
    console.log("Modelo que respondió:", cuerpo?.modelo);
} else {
    console.log("(sin TOKEN: se omite la prueba con sesión válida)");
}

process.exit(fallos > 0 ? 1 : 0);