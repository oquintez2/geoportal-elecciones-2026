import "server-only";

/**
 * Unico lugar que conoce la base. Usa la API REST de Supabase
 * (PostgREST) con la clave publicable, y solo se ejecuta en el servidor.
 */

const URL_BASE = process.env.SUPABASE_URL;
const CLAVE = process.env.SUPABASE_PUBLISHABLE_KEY;

export async function consultar<T>(
  recurso: string,
  params: Record<string, string> = {}
): Promise<T> {
  if (!URL_BASE || !CLAVE) {
    throw new Error("Faltan SUPABASE_URL o SUPABASE_PUBLISHABLE_KEY en el entorno");
  }

  const url = new URL(`${URL_BASE}/rest/v1/${recurso}`);
  for (const [clave, valor] of Object.entries(params)) {
    url.searchParams.set(clave, valor);
  }

  const respuesta = await fetch(url, {
    headers: {
      apikey: CLAVE,
      Authorization: `Bearer ${CLAVE}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!respuesta.ok) {
    const texto = await respuesta.text();
    throw new Error(`Supabase ${respuesta.status} en ${recurso}: ${texto.slice(0, 300)}`);
  }

  return (await respuesta.json()) as T;
}
