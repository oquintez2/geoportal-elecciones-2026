const NUMERO = new Intl.NumberFormat("es-EC");

export function fmt(n: number | null | undefined): string {
  return n === null || n === undefined || Number.isNaN(n) ? "—" : NUMERO.format(n);
}

export function fmtCompacto(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  if (Math.abs(n) >= 1_000_000) {
    return (n / 1_000_000).toLocaleString("es-EC", { maximumFractionDigits: 1 }) + " M";
  }
  if (Math.abs(n) >= 10_000) {
    return (n / 1_000).toLocaleString("es-EC", { maximumFractionDigits: 0 }) + " mil";
  }
  return NUMERO.format(n);
}

export function fmtPct(n: number | null | undefined): string {
  return n === null || n === undefined || Number.isNaN(n)
    ? "—"
    : n.toLocaleString("es-EC", { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + " %";
}

export function sinAcentos(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const PALABRAS_VACIAS = new Set([
  "DE", "DEL", "LA", "EL", "LOS", "LAS", "Y", "POR", "EN", "A", "AL",
  "PARA", "CON",
]);

/** Nombre corto legible para leyendas y listas. */
export function acortarOrg(nombre: string | null | undefined): string {
  if (!nombre) return "—";

  // "MOVIMIENTO ACCION DEMOCRATICA NACIONAL, ADN" -> "ADN"
  const partes = nombre.split(",").map((p) => p.trim()).filter(Boolean);
  if (partes.length > 1) {
    const ultima = partes[partes.length - 1];
    if (ultima.length <= 16) return ultima;
  }

  // "PSC - MADERA DE GUERRERO" -> "PSC-MG"
  const conGuion = nombre.split(" - ");
  if (conGuion.length > 1 && conGuion[0].trim().length <= 10) {
    const resto = conGuion
      .slice(1)
      .join(" ")
      .split(/\s+/)
      .filter((p) => p.length > 1 && !PALABRAS_VACIAS.has(p.toUpperCase()))
      .map((p) => p[0])
      .join("")
      .slice(0, 4)
      .toUpperCase();
    return resto ? `${conGuion[0].trim()}-${resto}` : conGuion[0].trim();
  }

  const base = partes[partes.length - 1] ?? nombre;
  const palabras = base
    .split(/\s+/)
    .filter((p) => p.length > 1 && !PALABRAS_VACIAS.has(p.toUpperCase()));
  if (palabras.length >= 2) {
    const iniciales = palabras.map((p) => p[0]).join("");
    if (iniciales.length >= 2 && iniciales.length <= 6) return iniciales.toUpperCase();
  }
  return base.length > 26 ? base.slice(0, 24) + "…" : base;
}

export function fmtFecha(iso: string | null | undefined): string {
  if (!iso) return "sin fecha";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return iso;
  return fecha.toLocaleString("es-EC", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
