import { cargarEntorno } from "./lib.mjs";

const env = cargarEntorno();
const base = env.SUPABASE_URL + "/rest/v1";
const headers = {
  apikey: env.SUPABASE_PUBLISHABLE_KEY,
  Authorization: `Bearer ${env.SUPABASE_PUBLISHABLE_KEY}`,
};

async function pedir(ruta) {
  const t0 = Date.now();
  const r = await fetch(base + ruta, { headers });
  const texto = await r.text();
  return { status: r.status, ms: Date.now() - t0, bytes: Buffer.byteLength(texto), texto };
}

const pruebas = [
  "/api_resumen?cod_dignidad=eq.18&nivel=eq.CANTON",
  "/api_org_nivel?cod_dignidad=eq.18&nivel=eq.CANTON&order=votos.desc&limit=3",
  "/api_territorios?cod_dignidad=eq.18&nivel=eq.CANTON&order=votos_1.desc&limit=1",
  "/api_mapa_provincias?select=id_territorio,provincia&limit=2",
  "/api_mapa_cantones?select=id_territorio,provincia,canton,geometry&limit=1",
];

for (const ruta of pruebas) {
  const r = await pedir(ruta);
  console.log(`\n${r.status} ${r.ms}ms ${r.bytes}B  ${ruta}`);
  console.log(r.texto.slice(0, 420));
}

// Tamano completo de las geometrias
const full = await pedir("/api_mapa_cantones?select=*");
console.log(`\nCantones completo: ${full.status} ${full.ms}ms ${(full.bytes / 1024 / 1024).toFixed(2)} MB`);
const fullP = await pedir("/api_mapa_provincias?select=*");
console.log(`Provincias completo: ${fullP.status} ${fullP.ms}ms ${(fullP.bytes / 1024).toFixed(0)} KB`);
