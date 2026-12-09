import { connection } from "next/server";
import { consultar } from "@/lib/servidor";
import type { Resumen } from "@/lib/tipos";

/**
 * Ruta de salud: lee una tabla real.
 * La usan la verificacion y la tarea que evita la pausa de Supabase.
 */
export async function GET() {
  await connection();

  try {
    const filas = await consultar<Resumen[]>("api_resumen", {
      cod_dignidad: "eq.18",
      nivel: "eq.CANTON",
      select: "territorios,votos_validos,participacion,actas_pendientes",
      limit: "1",
    });

    return Response.json(
      { ok: true, base: "elecciones_2026", alcaldes: filas[0] ?? null },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : "Error desconocido";
    return Response.json({ ok: false, error: mensaje }, { status: 503 });
  }
}
