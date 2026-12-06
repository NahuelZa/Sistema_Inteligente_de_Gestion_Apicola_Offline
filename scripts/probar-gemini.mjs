// Uso (PowerShell):
//   $env:GEMINI_API_KEY="tu-clave"
//   $env:GEMINI_MODEL="gemini-3.8-flash"   (opcional)
//   node scripts/probar-gemini.mjs
const clave = process.env.GEMINI_API_KEY;
const modelo = process.env.GEMINI_MODEL || "gemini-3.8-flash";
if (!clave) {
    console.error("Falta GEMINI_API_KEY");
    process.exit(1);
}
const base = "https://generativelanguage.googleapis.com/v1beta";
const cabeceras = { "Content-Type": "application/json", "x-goog-api-key": clave };

async function medir(nombre, fn) {
    const inicio = Date.now();
    try {
        const resultado = await fn();
        console.log(`${nombre}: ${Date.now() - inicio} ms\n`);
        return resultado;
    } catch (error) {
        console.log(`${nombre}: ERROR tras ${Date.now() - inicio} ms ->`, error.name, error.message, error.cause ?? "", "\n");
        return null;
    }
}

// 1. Modelos que tu clave puede usar
const modelos = await medir("Listar modelos", async () => {
    const r = await fetch(`${base}/models?pageSize=100`, { headers: cabeceras, signal: AbortSignal.timeout(20000) });
    console.log("  estado:", r.status);
    const json = await r.json();
    if (!r.ok) {
        console.log("  cuerpo:", JSON.stringify(json).slice(0, 300));
        return null;
    }
    return json.models ?? [];
});

if (modelos) {
    const flash = modelos
        .filter((m) => m.supportedGenerationMethods?.includes("generateContent") && /flash/i.test(m.name))
        .map((m) => m.name.replace("models/", ""));
    console.log("Modelos Flash disponibles:\n  " + flash.join("\n  ") + "\n");
    console.log(`¿Está "${modelo}" en la lista?`, flash.includes(modelo) ? "SÍ" : "NO", "\n");
}

// 2. Llamada real, con el mismo formato de pedido que usa la función
await medir(`generateContent con ${modelo}`, async () => {
    const r = await fetch(`${base}/models/${encodeURIComponent(modelo)}:generateContent`, {
        method: "POST",
        headers: cabeceras,
        body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Devolvé un objeto con la clave saludo y el valor hola." }] }],
            generationConfig: {
                responseFormat: {
                    text: {
                        mimeType: "APPLICATION_JSON",
                        schema: { type: "object", properties: { saludo: { type: "string" } }, required: ["saludo"] },
                    },
                },
            },
        }),
        signal: AbortSignal.timeout(30000),
    });
    console.log("  estado:", r.status);
    console.log("  cuerpo:", (await r.text()).slice(0, 400));
});