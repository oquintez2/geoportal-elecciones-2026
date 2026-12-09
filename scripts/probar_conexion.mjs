import { conexion } from "./lib.mjs";

const c = conexion();
try {
  await c.connect();
  const v = await c.query("select version() as v, current_database() db, current_user usr");
  console.log("CONECTADO:", v.rows[0].db, "|", v.rows[0].usr);
  console.log(v.rows[0].v.split(",")[0]);
  const ext = await c.query("select extname from pg_extension order by 1");
  console.log("Extensiones:", ext.rows.map((r) => r.extname).join(", "));
  const esp = await c.query("select current_setting('server_version_num')::int as n");
  console.log("server_version_num:", esp.rows[0].n);
} catch (e) {
  console.error("ERROR DE CONEXION:", e.message);
  process.exitCode = 1;
} finally {
  await c.end().catch(() => {});
}
