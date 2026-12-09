import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { conexion, RAIZ } from "./lib.mjs";

const dir = path.join(RAIZ, "db", "migrations");
const archivos = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

const c = conexion();
await c.connect();
try {
  await c.query(`
    create table if not exists schema_migraciones (
      version text primary key,
      aplicada_en timestamptz not null default now()
    )`);
  const { rows } = await c.query("select version from schema_migraciones");
  const aplicadas = new Set(rows.map((r) => r.version));

  let nuevas = 0;
  for (const archivo of archivos) {
    if (aplicadas.has(archivo)) {
      console.log(`= ya aplicada: ${archivo}`);
      continue;
    }
    const sql = readFileSync(path.join(dir, archivo), "utf8");
    console.log(`> aplicando: ${archivo}`);
    await c.query("begin");
    try {
      await c.query(sql);
      await c.query("insert into schema_migraciones (version) values ($1)", [archivo]);
      await c.query("commit");
      nuevas++;
    } catch (e) {
      await c.query("rollback");
      throw new Error(`${archivo}: ${e.message}`);
    }
  }
  console.log(nuevas ? `OK, ${nuevas} migracion(es) aplicada(s).` : "Base al dia.");
} catch (e) {
  console.error("ERROR:", e.message);
  process.exitCode = 1;
} finally {
  await c.end().catch(() => {});
}
