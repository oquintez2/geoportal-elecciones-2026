"use client";

import { useEffect, useRef, useState } from "react";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Territorio } from "@/lib/tipos";
import { fmt, fmtPct } from "@/lib/formato";

type Estilos = {
  territorios: Record<string, Territorio>;
  colores: Record<string, string>;
  orgFiltro: string | null;
  seleccionado: string | null;
};

type Props = {
  datos: FeatureCollection;
  territorios: Record<string, Territorio>;
  colores: Record<string, string>;
  orgFiltro: string | null;
  seleccionado: string | null;
  onSeleccionar: (id: string) => void;
};

function estilo(feature: Feature<Geometry, { id_territorio?: string }> | undefined, e: Estilos) {
  const id = feature?.properties?.id_territorio ?? "";
  const territorio = e.territorios[id];

  if (!territorio) {
    return { color: "#cbd5e1", weight: 0.6, fillColor: "#e2e8f0", fillOpacity: 0.5 };
  }

  const color = e.colores[territorio.organizacion_1 ?? ""] ?? "#94a3b8";
  const atenuado = Boolean(e.orgFiltro) && territorio.organizacion_1 !== e.orgFiltro;
  const elegido = id === e.seleccionado;

  return {
    color: elegido ? "#0f172a" : "#ffffff",
    weight: elegido ? 3 : 0.8,
    fillColor: color,
    fillOpacity: atenuado ? 0.1 : 0.8,
  };
}

function contenidoTooltip(territorio: Territorio | undefined): HTMLElement {
  const caja = document.createElement("div");
  caja.style.fontFamily = "system-ui, sans-serif";
  caja.style.minWidth = "180px";

  if (!territorio) {
    caja.textContent = "Sin datos electorales";
    caja.style.fontSize = "12px";
    return caja;
  }

  const titulo = document.createElement("div");
  titulo.textContent = territorio.territorio;
  titulo.style.fontWeight = "700";
  titulo.style.fontSize = "13px";
  titulo.style.color = "#0f172a";

  const org = document.createElement("div");
  org.textContent = territorio.organizacion_1 ?? "—";
  org.style.fontSize = "11px";
  org.style.color = "#475569";
  org.style.marginTop = "2px";

  const ganador = document.createElement("div");
  ganador.textContent = territorio.candidato_1 ?? "—";
  ganador.style.fontSize = "12px";
  ganador.style.fontWeight = "600";
  ganador.style.marginTop = "6px";

  const votos = document.createElement("div");
  votos.textContent = `${fmt(territorio.votos_1)} votos · ${fmtPct(territorio.porc_1)}`;
  votos.style.fontSize = "11px";
  votos.style.color = "#334155";
  votos.style.marginTop = "2px";

  caja.append(titulo, org, ganador, votos);
  return caja;
}

export default function Mapa({
  datos,
  territorios,
  colores,
  orgFiltro,
  seleccionado,
  onSeleccionar,
}: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const capaRef = useRef<L.GeoJSON | null>(null);
  const [listo, setListo] = useState(false);

  const seleccionarRef = useRef(onSeleccionar);
  seleccionarRef.current = onSeleccionar;

  const estilosRef = useRef<Estilos>({ territorios, colores, orgFiltro, seleccionado });
  estilosRef.current = { territorios, colores, orgFiltro, seleccionado };

  // Crear el mapa una sola vez
  useEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    let cancelado = false;
    let observador: ResizeObserver | null = null;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelado || !el) return;

      const mapa = L.map(el, { zoomControl: false });
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Teselas © Esri · Resultados: CNE 2026",
          maxZoom: 16,
        }
      ).addTo(mapa);
      L.control.zoom({ position: "bottomright" }).addTo(mapa);
      mapa.setView([-1.7, -78.4], 7);

      observador = new ResizeObserver(() => mapa.invalidateSize());
      observador.observe(el);

      mapaRef.current = mapa;
      if (!cancelado) setListo(true);
    })();

    return () => {
      cancelado = true;
      observador?.disconnect();
      capaRef.current = null;
      mapaRef.current?.remove();
      mapaRef.current = null;
      setListo(false);
    };
  }, []);

  // Dibujar / cambiar de capa (cantones o provincias)
  useEffect(() => {
    if (!listo || !mapaRef.current) return;
    let vivo = true;

    (async () => {
      const L = (await import("leaflet")).default;
      if (!vivo || !mapaRef.current) return;

      if (capaRef.current) {
        mapaRef.current.removeLayer(capaRef.current);
        capaRef.current = null;
      }

      const capa = L.geoJSON(datos, {
        style: (feature) => estilo(feature as Feature<Geometry, { id_territorio?: string }>, estilosRef.current),
        onEachFeature: (feature, layer) => {
          const id = (feature.properties as { id_territorio?: string })?.id_territorio ?? "";
          layer.bindTooltip(contenidoTooltip(estilosRef.current.territorios[id]), {
            sticky: true,
            direction: "top",
            className: "geo-tooltip",
            opacity: 1,
          });
          layer.on("click", () => seleccionarRef.current(id));
          layer.on("mouseover", () => {
            (layer as L.Path).setStyle({ weight: 2, color: "#475569" });
          });
          layer.on("mouseout", () => {
            if (capaRef.current) {
              const actual = (layer as L.Path & { feature?: Feature }).feature;
              (layer as L.Path).setStyle(
                estilo(actual as Feature<Geometry, { id_territorio?: string }>, estilosRef.current)
              );
            }
          });
        },
      }).addTo(mapaRef.current);

      capaRef.current = capa;

      // Encuadrar el continente: Galapagos queda fuera de la vista inicial.
      const continentales = datos.features.filter(
        (f) => (f.properties as { provincia?: string } | null)?.provincia !== "GALAPAGOS"
      );
      const paraLimites: FeatureCollection =
        continentales.length > 0 ? { ...datos, features: continentales } : datos;
      const limites = L.geoJSON(paraLimites).getBounds();
      if (limites.isValid()) mapaRef.current.fitBounds(limites, { padding: [10, 10] });
    })();

    return () => {
      vivo = false;
      if (capaRef.current && mapaRef.current) {
        mapaRef.current.removeLayer(capaRef.current);
        capaRef.current = null;
      }
    };
  }, [datos, listo]);

  // Actualizar solo estilos (seleccion, filtro por organizacion)
  useEffect(() => {
    const capa = capaRef.current;
    if (!capa) return;
    capa.eachLayer((layer) => {
      const feature = (layer as L.Path & { feature?: Feature }).feature;
      (layer as L.Path).setStyle(
        estilo(feature as Feature<Geometry, { id_territorio?: string }>, estilosRef.current)
      );
    });
  }, [seleccionado, orgFiltro, colores, territorios]);

  return <div ref={contenedor} className="absolute inset-0 z-0" />;
}
