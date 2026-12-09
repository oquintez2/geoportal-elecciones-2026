import { conexion } from "./lib.mjs";
const c = conexion();
await c.connect();
const t = await c.query(`
  select table_name, table_type
  from information_schema.tables
  where table_schema = 'public'
  order by table_name`);
console.log("Tablas en public:", t.rows.length);
for (const r of t.rows) console.log(" -", r.table_type, r.table_name);
const v = await c.query("select count(*)::int n from information_schema.views where table_schema='public'");
console.log("Vistas:", v.rows[0].n);
await c.end();
