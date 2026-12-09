// Carga el GeoPackage original a PostgreSQL/PostGIS.
// - Lee directo el .gpkg (SQLite) con node:sqlite, sin GDAL.
// - Repetible: solo llena tablas vacias, no pisa lo editado en QGIS.
// - Extrae el WKB de cada geometria GeoPackage y lo inserta con ST_GeomFromWKB.

import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { conexion, RAIZ } from "./lib.mjs";

const GPKG = path.join(RAIZ, "capas", "elecciones_2026.gpkg");
const CHUNK = 200;

/** Longitud del envolvente GeoPackage segun el indicador de flags. */
const ENVOLVENTE = [0, 32, 48, 48, 64];

function wkbHex(blob) {
  const b = Buffer.isBuffer(blob) ? blob : Buffer.from(blob);
  if (b[0] !== 0x47 || b[1] !== 0x50) throw new Error("Blob no es geometria GeoPackage");
  const flags = b[3];
  const ind = (flags >> 1) & 0x07;
  const offset = 8 + (ENVOLVENTE[ind] ?? 0);
  return b.subarray(offset).toString("hex");
}

async function cargarGeometrias(c, tabla, filas, campos) {
  const { rows } = await c.query(`select count(*)::int as n from ${tabla}`);
  if (rows[0].n > 0) {
    console.log(`= ${tabla}: ya tiene ${rows[0].n} filas, se omite`);
    return;
  }
  await c.query("begin");
  try {
    for (let i = 0; i < filas.length; i += CHUNK) {
      const lote = filas.slice(i, i + CHUNK);
      const valores = [];
      const grupos = lote.map((fila, j) => {
        const base = j * (campos.length + 1);
        for (const campo of campos) valores.push(fila[campo]);
        valores.push(wkbHex(fila.geom));
        const ph = campos.map((_, k) => `$${base + k + 1}`);
        ph.push(`ST_GeomFromWKB(decode($${base + campos.length + 1}, 'hex'), 4326)`);
        return `(${ph.join(",")})`;
      });
      await c.query(
        `insert into ${tabla} (${campos.join(",")}, geom) values ${grupos.join(",")}`,
        valores
      );
    }
    await c.query("commit");
    console.log(`+ ${tabla}: ${filas.length} filas`);
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
}

async function cargarAtributos(c, tabla, filas) {
  const { rows } = await c.query(`select count(*)::int as n from ${tabla}`);
  if (rows[0].n > 0) {
    console.log(`= ${tabla}: ya tiene ${rows[0].n} filas, se omite`);
    return;
  }
  const campos = Object.keys(filas[0]);
  await c.query("begin");
  try {
    for (let i = 0; i < filas.length; i += CHUNK) {
      const lote = filas.slice(i, i + CHUNK);
      const valores = [];
      const grupos = lote.map((fila, j) => {
        const base = j * campos.length;
        for (const campo of campos) valores.push(fila[campo]);
        return `(${campos.map((_, k) => `$${base + k + 1}`).join(",")})`;
      });
      await c.query(
        `insert into ${tabla} (${campos.join(",")}) values ${grupos.join(",")}`,
        valores
      );
    }
    await c.query("commit");
    console.log(`+ ${tabla}: ${filas.length} filas`);
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
}

const gpkg = new DatabaseSync(GPKG, { readOnly: true });
const c = conexion();

try {
  await c.connect();
  console.log("Cargando desde", GPKG);

  // --- Capas con geometria: se reproyectan a 4326 (ya vienen en 4326) ---
  const provincias = gpkg
    .prepare('select ID, CODPRO, PROVINCIA, geom from "provincias" order by ID')
    .all()
    .map((r) => ({
      id_territorio: r.ID,
      codpro: r.CODPRO,
      provincia: r.PROVINCIA,
      geom: r.geom,
    }));
  await cargarGeometrias(c, "provincias", provincias, ["id_territorio", "codpro", "provincia"]);

  const cantones = gpkg
    .prepare('select ID, CODPRO, PROVINCIA, CODCAN, CANTON, geom from "cantones" order by ID')
    .all()
    .map((r) => ({
      id_territorio: r.ID,
      codpro: r.CODPRO,
      provincia: r.PROVINCIA,
      codcan: r.CODCAN,
      canton: r.CANTON,
      geom: r.geom,
    }));
  await cargarGeometrias(c, "cantones", cantones, [
    "id_territorio", "codpro", "provincia", "codcan", "canton",
  ]);

  // --- Tablas ---
  const territorios = gpkg
    .prepare(`select COD_DIGNIDAD cod_dignidad, DIGNIDAD dignidad, NIVEL nivel,
                     ID id_territorio, TERRITORIO territorio, PROVINCIA provincia,
                     CANTON canton, CANDIDATO_1 candidato_1, ORGANIZACION_1 organizacion_1,
                     VOTOS_1 votos_1, PORC_1 porc_1, CANDIDATO_2 candidato_2,
                     ORGANIZACION_2 organizacion_2, VOTOS_2 votos_2, PORC_2 porc_2,
                     N_OPCIONES n_opciones, VOTOS_VALIDOS votos_validos, NULOS nulos,
                     BLANCOS blancos, SUFRAGANTES sufragantes, ELECTORES electores,
                     PARTICIPACION participacion, ACTAS_VALIDAS actas_validas,
                     ACTAS_NOVEDAD actas_novedad, ACTAS_PENDIENTES actas_pendientes,
                     CORTE_CNE corte_cne
              from territorios order by COD_DIGNIDAD, NIVEL, ID`)
    .all();
  await cargarAtributos(c, "territorios", territorios);

  const resultados = gpkg
    .prepare(`select COD_DIGNIDAD cod_dignidad, DIGNIDAD dignidad, NIVEL nivel,
                     ID id_territorio, TERRITORIO territorio, PUESTO puesto,
                     CANDIDATO candidato, ORGANIZACION organizacion, LISTAS listas,
                     VOTOS votos, PORCENTAJE porcentaje
              from resultados order by COD_DIGNIDAD, NIVEL, ID, PUESTO`)
    .all();
  await cargarAtributos(c, "resultados", resultados);

  // --- Verificacion rapida ---
  const chk = await c.query(`
    select 'provincias' t, count(*)::int n from provincias
    union all select 'cantones', count(*)::int from cantones
    union all select 'territorios', count(*)::int from territorios
    union all select 'resultados', count(*)::int from resultados
    union all select 'geom_invalidas',
      (select count(*)::int from cantones where not ST_IsValid(geom))`);
  console.table(chk.rows);
  await c.query("notify pgrst, 'reload schema'");
} catch (e) {
  console.error("ERROR:", e.message);
  process.exitCode = 1;
} finally {
  await c.end().catch(() => {});
  gpkg.close();
}
