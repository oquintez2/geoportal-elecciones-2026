import { connection } from "next/server";
import { consultar } from "@/lib/servidor";
import type { DetalleFila } from "@/lib/tipos";

const DIGNIDADES: Record<string, "CANTON" | "PROVINCIA"> = {
  "18": "CANTON",
  "17": "PROVINCIA",
};

export async function GET(request: Request) {
  await connection();

  const { searchParams } = new URL(request.url);
  const dignidad = searchParams.get("dignidad") ?? "";
  const nivel = DIGNIDADES[dignidad];
  const id = searchParams.get("id") ?? "";

  const patron = nivel === "CANTON" ? /^CAN-\d+$/ : /^PRO-\d+$/;
  if (!nivel || !patron.test(id)) {
    return Response.json({ error: "Parametros invalidos" }, { status: 400 });
  }

  try {
    const filas = await consultar<DetalleFila[]>("api_resultados", {
      cod_dignidad: `eq.${dignidad}`,
      nivel: `eq.${nivel}`,
      id_territorio: `eq.${id}`,
      select: "puesto,candidato,organizacion,listas,votos,porcentaje",
      order: "puesto.asc",
      limit: "20",
    });

    return Response.json({ id_territorio: id, filas }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : "Error desconocido";
    return Response.json({ error: mensaje }, { status: 502 });
  }
}
