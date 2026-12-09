import { connection } from "next/server";
import type { FeatureCollection } from "geojson";
import { consultar } from "@/lib/servidor";
import type { ModoDatos, OrgNivel, Panel, Resumen, Territorio } from "@/lib/tipos";

// Colores estables para las organizaciones con mas territorios ganados.
const PALETA = [
  "#2563eb", "#dc2626", "#16a34a", "#d97706", "#7c3aed", "#0891b2",
  "#db2777", "#65a30d", "#ea580c", "#4f46e5", "#0d9488", "#b45309",
  "#be123c", "#4338ca", "#15803d", "#a21caf", "#0369a1", "#c2410c",
  "#6d28d9", "#166534",
];

const CAMPOS_TERRITORIO = [
  "cod_dignidad", "id_territorio", "territorio", "provincia", "canton",
  "candidato_1", "organizacion_1", "votos_1", "porc_1",
  "candidato_2", "organizacion_2", "votos_2", "porc_2",
  "n_opciones", "votos_validos", "participacion", "actas_pendientes", "corte_cne",
].join(",");

type FilaMapa = { geometry: GeoJSON.Geometry; [clave: string]: unknown };

function aColeccion(filas: FilaMapa[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: filas.map(({ geometry, ...propiedades }) => ({
      type: "Feature",
      properties: propiedades,
      geometry,
    })),
  };
}

async function cargarModo(dignidad: "17" | "18", nivel: "PROVINCIA" | "CANTON") {
  const [territorios, orgs, resumen] = await Promise.all([
    consultar<Territorio[]>("api_territorios", {
      cod_dignidad: `eq.${dignidad}`,
      nivel: `eq.${nivel}`,
      select: CAMPOS_TERRITORIO,
      order: "votos_1.desc",
    }),
    consultar<OrgNivel[]>("api_org_nivel", {
      cod_dignidad: `eq.${dignidad}`,
      nivel: `eq.${nivel}`,
      select: "organizacion,votos,territorios,ganados",
      order: "votos.desc",
      limit: "500",
    }),
    consultar<Resumen[]>("api_resumen", {
      cod_dignidad: `eq.${dignidad}`,
      nivel: `eq.${nivel}`,
      select: "territorios,votos_validos,participacion,actas_pendientes",
      limit: "1",
    }),
  ]);

  return {
    resumen: resumen[0] ?? {
      territorios: 0,
      votos_validos: 0,
      participacion: 0,
      actas_pendientes: 0,
    },
    territorios,
    orgs,
  } satisfies ModoDatos;
}

export async function GET() {
  // Fuerza lectura en tiempo de peticion (no en el build).
  await connection();

  try {
    const [cantones, provincias, modo18, modo17] = await Promise.all([
      consultar<FilaMapa[]>("api_mapa_cantones", {
        select: "id_territorio,provincia,canton,geometry",
      }),
      consultar<FilaMapa[]>("api_mapa_provincias", {
        select: "id_territorio,provincia,geometry",
      }),
      cargarModo("18", "CANTON"),
      cargarModo("17", "PROVINCIA"),
    ]);

    // Paleta por vista: primero quien mas territorios gano, luego votos.
    const coloresDe = (orgs: OrgNivel[]) => {
      const colores: Record<string, string> = {};
      [...orgs]
        .sort((a, b) => b.ganados - a.ganados || b.votos - a.votos)
        .slice(0, PALETA.length)
        .forEach((org, i) => {
          colores[org.organizacion] = PALETA[i];
        });
      return colores;
    };

    const panel: Panel = {
      corte: modo18.territorios[0]?.corte_cne ?? null,
      cantones: aColeccion(cantones),
      provincias: aColeccion(provincias),
      modos: { "18": modo18, "17": modo17 },
      colores: { "18": coloresDe(modo18.orgs), "17": coloresDe(modo17.orgs) },
    };

    return Response.json(panel, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : "Error desconocido";
    return Response.json({ error: mensaje }, { status: 502 });
  }
}
