import { cargarEntorno } from "./lib.mjs";
const env = cargarEntorno();
const h = { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${env.SUPABASE_PUBLISHABLE_KEY}` };
const r = await fetch(`${env.SUPABASE_URL}/rest/v1/api_org_nivel?cod_dignidad=eq.18&nivel=eq.CANTON&select=organizacion,votos,ganados&order=votos.desc&limit=14`, { headers: h });
console.table(await r.json());
