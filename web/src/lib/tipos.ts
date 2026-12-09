import type { FeatureCollection } from "geojson";

export type Territorio = {
  id_territorio: string;
  territorio: string;
  provincia: string | null;
  canton: string | null;
  candidato_1: string | null;
  organizacion_1: string | null;
  votos_1: number | null;
  porc_1: number | null;
  candidato_2: string | null;
  organizacion_2: string | null;
  votos_2: number | null;
  porc_2: number | null;
  n_opciones: number | null;
  votos_validos: number | null;
  participacion: number | null;
  actas_pendientes: number | null;
  corte_cne: string | null;
};

export type OrgNivel = {
  organizacion: string;
  votos: number;
  territorios: number;
  ganados: number;
};

export type Resumen = {
  territorios: number;
  votos_validos: number;
  participacion: number;
  actas_pendientes: number;
};

export type ModoDatos = {
  resumen: Resumen;
  territorios: Territorio[];
  orgs: OrgNivel[];
};

export type Panel = {
  corte: string | null;
  cantones: FeatureCollection;
  provincias: FeatureCollection;
  modos: Record<"17" | "18", ModoDatos>;
  colores: Record<"17" | "18", Record<string, string>>;
};

export type DetalleFila = {
  puesto: number;
  candidato: string | null;
  organizacion: string | null;
  listas: number | null;
  votos: number | null;
  porcentaje: number | null;
};
