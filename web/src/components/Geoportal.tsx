"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DetalleFila, Panel, Territorio } from "@/lib/tipos";
import {
  acortarOrg,
  fmt,
  fmtCompacto,
  fmtFecha,
  fmtPct,
  sinAcentos,
} from "@/lib/formato";
import Mapa from "./Mapa";

type Modo = "18" | "17";

const MODOS: { id: Modo; titulo: string; subtitulo: string }[] = [
  { id: "18", titulo: "Alcaldes", subtitulo: "por cantón" },
  { id: "17", titulo: "Prefectos", subtitulo: "por provincia" },
];

const GRIS = "#94a3b8";

export default function Geoportal() {
  const [datos, setDatos] = useState<Panel | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modo, setModo] = useState<Modo>("18");
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<DetalleFila[] | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [orgFiltro, setOrgFiltro] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const respuesta = await fetch("/api/panel", { cache: "no-store" });
      const json = await respuesta.json();
      if (!respuesta.ok) throw new Error(json.error ?? "No se pudo cargar el panel");
      setDatos(json as Panel);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Detalle de candidatos del territorio seleccionado
  useEffect(() => {
    if (!seleccion) {
      setDetalle(null);
      return;
    }
    let vivo = true;
    setCargandoDetalle(true);
    fetch(`/api/detalle?dignidad=${modo}&id=${seleccion}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (vivo) setDetalle(Array.isArray(j.filas) ? (j.filas as DetalleFila[]) : []);
      })
      .catch(() => {
        if (vivo) setDetalle([]);
      })
      .finally(() => {
        if (vivo) setCargandoDetalle(false);
      });
    return () => {
      vivo = false;
    };
  }, [seleccion, modo]);

  const modoActual = datos?.modos[modo];
  const coleccion = modo === "18" ? datos?.cantones : datos?.provincias;
  const etiquetaTerritorio = modo === "18" ? "cantones" : "provincias";
  const colores = datos?.colores?.[modo] ?? {};

  const territoriosPorId = useMemo(() => {
    const mapa: Record<string, Territorio> = {};
    for (const t of modoActual?.territorios ?? []) mapa[t.id_territorio] = t;
    return mapa;
  }, [modoActual]);

  const lista = useMemo(() => {
    if (!modoActual) return [];
    let filas = modoActual.territorios;
    if (orgFiltro) filas = filas.filter((t) => t.organizacion_1 === orgFiltro);
    const q = sinAcentos(busqueda.trim());
    if (q) {
      filas = filas.filter(
        (t) =>
          sinAcentos(t.territorio).includes(q) ||
          sinAcentos(t.provincia ?? "").includes(q)
      );
    }
    return filas;
  }, [modoActual, orgFiltro, busqueda]);

  const leyenda = useMemo(() => {
    if (!datos || !modoActual) return [];
    return modoActual.orgs
      .filter((o) => o.ganados > 0 && colores[o.organizacion])
      .sort((a, b) => b.ganados - a.ganados || b.votos - a.votos)
      .slice(0, 9);
  }, [datos, modoActual]);

  const maxOrg = useMemo(
    () => Math.max(1, ...(modoActual?.orgs.slice(0, 12).map((o) => o.votos) ?? [1])),
    [modoActual]
  );

  const seleccionado = seleccion ? territoriosPorId[seleccion] : undefined;
  const colorSeleccion =
    (seleccionado?.organizacion_1 && colores[seleccionado.organizacion_1]) || GRIS;

  function cambiarModo(nuevo: Modo) {
    if (nuevo === modo) return;
    setModo(nuevo);
    setSeleccion(null);
    setDetalle(null);
    setOrgFiltro(null);
    setBusqueda("");
  }

  if (cargando) {
    return (
      <div className="grid h-dvh place-items-center bg-slate-100">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-700" />
          <p className="text-sm">Cargando resultados del CNE…</p>
        </div>
      </div>
    );
  }

  if (error || !datos || !modoActual || !coleccion) {
    return (
      <div className="grid h-dvh place-items-center bg-slate-100 p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">No se pudieron cargar los datos</h1>
          <p className="mt-2 break-words text-sm text-slate-600">{error}</p>
          <button
            onClick={() => void cargar()}
            className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const r = modoActual.resumen;

  return (
    <div className="flex h-dvh flex-col bg-slate-100 md:flex-row">
      <aside className="order-2 flex min-h-0 w-full flex-1 flex-col overflow-hidden border-t border-slate-200 bg-white md:order-1 md:h-full md:w-[380px] md:flex-none md:border-t-0 md:border-r xl:w-[440px]">
        <header className="shrink-0 border-b border-slate-200 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-blue-700">
            CNE · 29 nov 2026
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            Elecciones Seccionales 2026
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Resultados preliminares · corte {fmtFecha(datos.corte)}
          </p>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="px-5 pt-4">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {MODOS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => cambiarModo(m.id)}
                  className={`rounded-md px-3 py-2 text-left transition ${
                    modo === m.id
                      ? "bg-white shadow-sm ring-1 ring-slate-200"
                      : "hover:bg-white/60"
                  }`}
                >
                  <span
                    className={`block text-sm font-semibold ${
                      modo === m.id ? "text-blue-700" : "text-slate-600"
                    }`}
                  >
                    {m.titulo}
                  </span>
                  <span className="block text-[11px] text-slate-500">{m.subtitulo}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 px-5 pt-4">
            <Kpi etiqueta={`${etiquetaTerritorio}`} valor={fmt(r.territorios)} />
            <Kpi etiqueta="Votos válidos" valor={fmtCompacto(r.votos_validos)} />
            <Kpi etiqueta="Participación" valor={fmtPct(r.participacion)} />
            <Kpi etiqueta="Actas pendientes" valor={fmt(r.actas_pendientes)} />
          </div>

          <div className="px-5 pt-5">
            <label className="relative block">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                ⌕
              </span>
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder={`Buscar ${modo === "18" ? "cantón" : "provincia"}…`}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:bg-white"
              />
            </label>
          </div>

          {orgFiltro && (
            <div className="px-5 pt-3">
              <button
                onClick={() => setOrgFiltro(null)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-left text-xs text-blue-900"
              >
                <span className="truncate">
                  Filtrando: <strong>{acortarOrg(orgFiltro)}</strong>
                </span>
                <span className="shrink-0 font-semibold">Quitar ✕</span>
              </button>
            </div>
          )}

          <section className="pt-5">
            <div className="flex items-end justify-between px-5">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                {modo === "18" ? "Ganadores por cantón" : "Ganadores por provincia"}
              </h2>
              <span className="text-[11px] tabular-nums text-slate-400">
                {lista.length} {etiquetaTerritorio}
              </span>
            </div>
            <div className="mt-2">
              {lista.length === 0 && (
                <p className="px-5 py-6 text-sm text-slate-500">Sin coincidencias.</p>
              )}
              {lista.map((t, i) => {
                const color = (t.organizacion_1 && colores[t.organizacion_1]) || GRIS;
                const activo = t.id_territorio === seleccion;
                return (
                  <button
                    key={t.id_territorio}
                    onClick={() => setSeleccion(t.id_territorio)}
                    className={`flex w-full items-start gap-3 border-b border-slate-100 px-5 py-3 text-left transition hover:bg-blue-50/60 ${
                      activo ? "bg-blue-50" : ""
                    }`}
                  >
                    <span className="mt-0.5 w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-400">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {t.territorio}
                        </span>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-600">
                          {fmtPct(t.porc_1)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ background: color }}
                        />
                        <span className="truncate font-medium">{acortarOrg(t.organizacion_1)}</span>
                        <span className="text-slate-300">·</span>
                        <span className="truncate">{t.candidato_1 ?? "—"}</span>
                      </span>
                      <span className="mt-0.5 block text-[11px] tabular-nums text-slate-400">
                        {fmt(t.votos_1)} votos
                        {t.provincia && modo === "18" ? ` · ${t.provincia}` : ""}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="border-t border-slate-200 pt-4">
            <div className="flex items-end justify-between px-5">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Por organización política
              </h2>
              <span className="text-[11px] text-slate-400">toca para filtrar</span>
            </div>
            <div className="mt-2 px-5 pb-6">
              {modoActual.orgs.slice(0, 12).map((o) => {
                const color = colores[o.organizacion] || GRIS;
                const activo = orgFiltro === o.organizacion;
                return (
                  <button
                    key={o.organizacion}
                    onClick={() => setOrgFiltro(activo ? null : o.organizacion)}
                    className={`mt-1 block w-full rounded-lg px-2 py-1.5 text-left transition hover:bg-slate-50 ${
                      activo ? "bg-slate-100" : ""
                    }`}
                    title={o.organizacion}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ background: color }}
                        />
                        <span className="truncate text-xs font-semibold text-slate-800">
                          {acortarOrg(o.organizacion)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] font-medium tabular-nums text-slate-500">
                        {fmtCompacto(o.votos)}
                      </span>
                    </span>
                    <span className="mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${Math.max(2, (o.votos / maxOrg) * 100)}%`, background: color }}
                      />
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      {o.ganados} {modo === "18" ? "alcaldías" : "prefecturas"} ·{" "}
                      {o.territorios} territorios
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </aside>

      <main className="relative order-1 h-[46dvh] w-full md:order-2 md:h-full md:flex-1">
        <Mapa
          datos={coleccion}
          territorios={territoriosPorId}
          colores={colores}
          orgFiltro={orgFiltro}
          seleccionado={seleccion}
          onSeleccionar={setSeleccion}
        />

        {!seleccion && (
          <div className="absolute left-3 top-3 z-[500] max-w-[250px] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            {modo === "18" ? "Alcaldía ganadora" : "Prefectura ganadora"}
          </p>
          <ul className="mt-2 space-y-1">
            {leyenda.map((o) => (
              <li key={o.organizacion}>
                <button
                  onClick={() => setOrgFiltro(orgFiltro === o.organizacion ? null : o.organizacion)}
                  className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-slate-100"
                  title={o.organizacion}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ background: colores[o.organizacion] }}
                  />
                  <span className="truncate text-[11px] text-slate-700">
                    {acortarOrg(o.organizacion)}
                  </span>
                </button>
              </li>
            ))}
            <li className="flex items-center gap-2 px-1 pt-0.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: GRIS }} />
              <span className="text-[11px] text-slate-500">Otras organizaciones locales</span>
            </li>
          </ul>
          </div>
        )}

        <div className="absolute bottom-2 left-2 z-[500] rounded bg-white/85 px-2 py-1 text-[10px] text-slate-500">
          Fuente: CNE · resultados preliminares
        </div>

        {seleccion && (
          <div className="absolute inset-x-3 bottom-3 z-[1000] max-h-[58%] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl md:inset-x-auto md:right-3 md:top-3 md:bottom-auto md:w-[340px] md:max-h-[calc(100%-1.5rem)]">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-slate-900">
                  {seleccionado?.territorio ?? seleccion}
                </h3>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                  {seleccionado?.provincia ?? ""}
                  {seleccionado?.canton && seleccionado?.canton !== seleccionado?.territorio
                    ? ` · ${seleccionado.canton}`
                    : ""}
                </p>
              </div>
              <button
                onClick={() => setSeleccion(null)}
                aria-label="Cerrar detalle"
                className="shrink-0 rounded-md px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {seleccionado && (
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
                <span
                  className="h-3 w-3 shrink-0 rounded-sm"
                  style={{ background: colorSeleccion }}
                />
                <span className="truncate text-xs font-semibold text-slate-700">
                  {seleccionado.organizacion_1 ?? "—"}
                </span>
              </div>
            )}

            <div className="px-4 py-3">
              {cargandoDetalle && (
                <p className="py-3 text-center text-xs text-slate-500">Cargando candidatos…</p>
              )}
              {!cargandoDetalle && detalle && detalle.length === 0 && (
                <p className="py-3 text-center text-xs text-slate-500">Sin candidatos registrados.</p>
              )}
              {!cargandoDetalle &&
                detalle?.map((f) => {
                  const color = (f.organizacion && colores[f.organizacion]) || GRIS;
                  return (
                    <div key={`${f.puesto}-${f.candidato}`} className="mb-2.5 last:mb-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-xs text-slate-800">
                          <span className="mr-1 tabular-nums text-slate-400">{f.puesto}.</span>
                          {f.candidato ?? "—"}
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-700">
                          {fmtPct(f.porcentaje)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${Math.max(1, Number(f.porcentaje ?? 0))}%`,
                              background: color,
                            }}
                          />
                        </span>
                        <span className="w-[86px] shrink-0 text-right text-[10px] tabular-nums text-slate-400">
                          {fmt(f.votos)} votos
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-slate-500">
                        {acortarOrg(f.organizacion)}
                      </p>
                    </div>
                  );
                })}
            </div>

            {seleccionado && (
              <div className="grid grid-cols-3 gap-1 border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center">
                <div>
                  <p className="text-[9px] uppercase tracking-wide text-slate-400">Válidos</p>
                  <p className="text-[11px] font-semibold tabular-nums text-slate-700">
                    {fmt(seleccionado.votos_validos)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wide text-slate-400">Particip.</p>
                  <p className="text-[11px] font-semibold tabular-nums text-slate-700">
                    {fmtPct(seleccionado.participacion)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wide text-slate-400">Actas pend.</p>
                  <p className="text-[11px] font-semibold tabular-nums text-slate-700">
                    {fmt(seleccionado.actas_pendientes)}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function Kpi({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{etiqueta}</p>
      <p className="mt-0.5 text-lg font-bold tabular-nums leading-tight text-slate-900">{valor}</p>
    </div>
  );
}
