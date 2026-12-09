import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Lee ../.env.supabase sin depender de dotenv. */
export function cargarEntorno() {
  const archivo = path.join(RAIZ, ".env.supabase");
  const texto = readFileSync(archivo, "utf8");
  const vars = {};
  for (const linea of texto.split(/\r?\n/)) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith("#")) continue;
    const i = limpia.indexOf("=");
    if (i < 0) continue;
    vars[limpia.slice(0, i).trim()] = limpia.slice(i + 1).trim();
  }
  return vars;
}

export function conexion(vars = cargarEntorno()) {
  const url = vars.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL en .env.supabase");
  return new pg.Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  });
}
