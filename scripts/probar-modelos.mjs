// Uso (PowerShell):
//   $env:GEMINI_API_KEY="tu-clave"
//   node scripts/probar-modelos.mjs
//   (opcional) $env:MODELOS="modelo1,modelo2"
const clave = process.env.GEMINI_API_KEY;
if (!clave) {
    console.error("Falta GEMINI_API_KEY");
    process.exit(1);
}

const candidatos = (
    process.env.MODELOS ??
    "gemini-2.5-flash-lite,gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-2.5-flash,gemini-3.5-flash,gemini-3.8-flash"
).split(",");

const nullable = (tipo) => ({ type: [tipo, "null"] });
const esquema = {
    type: "object",
    properties: {
        acciones: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    tipo: { type: "string", enum: ["crear_apiario", "crear_colmena", "registrar_inspeccion"] },
                    datos: {
                        type: "object",
                        properties: {
                            colmenaRef: nullable("string"),
                            fecha: nullable("string"),
                            poblacion: nullable("string"),
                            reinaVista: nullable("boolean"),
                            estadoSanitario: nullable("string"),
                            enfermedadesDetectadas: nullable("string"),
                        },
                        required: ["colmenaRef", "fecha", "poblacion", "reinaVista", "estadoSanitario", "enfermedadesDetectadas"],
                    },
                },
                required: ["tipo", "datos"],
            },
        },
    },
    required: ["acciones"],
};

const instrucciones =
    "Convertí la nota de voz de un apicultor en acciones. Usá solo las referencias dadas (C1 = colmena COL-014). " +
    "No inventes datos: lo no mencionado va en null. Hoy es 2026-12-03. poblacion: baja/media/alta. estadoSanitario: bueno/alerta/enferma.";
const nota = "Hoy revisé la colmena COL-014. Población alta, vi la reina, hay varroa. Estado de alerta.";

console.log("Probando modelos de a uno (puede tardar un par de minutos)...\n");

for (const modelo of candidatos) {
    const inicio = Date.now();
    try {
        const r = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: instrucciones }] },
                    contents: [{ role: "user", parts: [{ text: nota }] }],
                    generationConfig: { responseFormat: { text: { mimeType: "APPLICATION_JSON", schema: esquema } } },
                }),
                signal: AbortSignal.timeout(30000),
            }
        );
        const cuerpo = await r.text();
        const ms = Date.now() - inicio;

        let resumen = "";
        if (r.ok) {
            try {
                const texto = JSON.parse(cuerpo).candidates[0].content.parts[0].text;
                resumen = JSON.stringify(JSON.parse(texto)).slice(0, 170);
            } catch {
                resumen = "(respuesta sin JSON válido)";
            }
        } else {
            resumen = cuerpo.replace(/\s+/g, " ").slice(0, 150);
        }
        console.log(`${modelo.padEnd(26)} estado ${r.status}  ${String(ms).padStart(5)} ms`);
        console.log(`   ${resumen}\n`);
    } catch (error) {
        console.log(`${modelo.padEnd(26)} ERROR tras ${Date.now() - inicio} ms (${error.name})\n`);
    }
}