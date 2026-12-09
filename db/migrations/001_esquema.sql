-- 001_esquema.sql
-- Tablas base del geoportal de elecciones 2026.
-- Se puede ejecutar mas de una vez (IF NOT EXISTS).

create extension if not exists postgis;

-- Control de migraciones aplicadas
create table if not exists schema_migraciones (
  version     text primary key,
  aplicada_en timestamptz not null default now()
);

-- Limites provinciales (4326)
create table if not exists provincias (
  id            bigserial primary key,
  id_territorio text not null unique,
  codpro        integer,
  provincia     text not null,
  geom          geometry(MultiPolygon, 4326) not null
);
create index if not exists provincias_geom_idx on provincias using gist (geom);

-- Limites cantonales (4326)
create table if not exists cantones (
  id            bigserial primary key,
  id_territorio text not null unique,
  codpro        integer,
  provincia     text not null,
  codcan        integer,
  canton        text not null,
  geom          geometry(MultiPolygon, 4326) not null
);
create index if not exists cantones_geom_idx on cantones using gist (geom);

-- Resumen por territorio y dignidad (para pintar el mapa)
create table if not exists territorios (
  id              bigserial primary key,
  cod_dignidad    integer not null,
  dignidad        text not null,
  nivel           text not null,
  id_territorio   text not null,
  territorio      text not null,
  provincia       text,
  canton          text,
  candidato_1     text,
  organizacion_1  text,
  votos_1         bigint,
  porc_1          numeric,
  candidato_2     text,
  organizacion_2  text,
  votos_2         numeric,
  porc_2          numeric,
  n_opciones      integer,
  votos_validos   bigint,
  nulos           numeric,
  blancos         numeric,
  sufragantes     numeric,
  electores       numeric,
  participacion   numeric,
  actas_validas   integer,
  actas_novedad   integer,
  actas_pendientes integer,
  corte_cne       text,
  constraint territorios_unico unique (cod_dignidad, nivel, id_territorio)
);
create index if not exists territorios_dignidad_idx on territorios (cod_dignidad, nivel);

-- Una fila por candidato o lista dentro de cada territorio y dignidad
create table if not exists resultados (
  id             bigserial primary key,
  cod_dignidad   integer not null,
  dignidad       text not null,
  nivel          text not null,
  id_territorio  text not null,
  territorio     text not null,
  puesto         integer not null,
  candidato      text,
  organizacion   text,
  listas         bigint,
  votos          bigint,
  porcentaje     numeric,
  constraint resultados_unico unique (cod_dignidad, nivel, id_territorio, puesto)
);
create index if not exists resultados_territorio_idx
  on resultados (cod_dignidad, nivel, id_territorio, puesto);
create index if not exists resultados_organizacion_idx
  on resultados (cod_dignidad, nivel, organizacion);
