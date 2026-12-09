-- 002_api_publica.sql
-- Lectura publica de solo lectura (RLS) y vistas que consume el sitio.
-- Se puede ejecutar mas de una vez.

-- ---------- RLS: lectura publica, sin escrituras ----------
alter table provincias  enable row level security;
alter table cantones    enable row level security;
alter table territorios enable row level security;
alter table resultados  enable row level security;

drop policy if exists lectura_publica on provincias;
drop policy if exists lectura_publica on cantones;
drop policy if exists lectura_publica on territorios;
drop policy if exists lectura_publica on resultados;

create policy lectura_publica on provincias  for select to anon, authenticated using (true);
create policy lectura_publica on cantones    for select to anon, authenticated using (true);
create policy lectura_publica on territorios for select to anon, authenticated using (true);
create policy lectura_publica on resultados  for select to anon, authenticated using (true);

revoke all on provincias, cantones, territorios, resultados from anon, authenticated;
grant select on provincias, cantones, territorios, resultados to anon, authenticated;

-- ---------- Vistas para el mapa ----------
-- Geometria como objeto JSON (no WKB) y redondeo a ~10 m.
create or replace view api_mapa_cantones
with (security_invoker = true) as
select id_territorio,
       provincia,
       canton,
       ST_AsGeoJSON(geom, 4)::json as geometry
from cantones;

create or replace view api_mapa_provincias
with (security_invoker = true) as
select id_territorio,
       provincia,
       ST_AsGeoJSON(geom, 5)::json as geometry
from provincias;

-- ---------- Vistas de consulta ----------
create or replace view api_territorios
with (security_invoker = true) as
select cod_dignidad, dignidad, nivel, id_territorio, territorio,
       provincia, canton,
       candidato_1, organizacion_1, votos_1, porc_1,
       candidato_2, organizacion_2, votos_2, porc_2,
       n_opciones, votos_validos, participacion,
       sufragantes, electores, actas_pendientes, corte_cne
from territorios;

create or replace view api_resultados
with (security_invoker = true) as
select cod_dignidad, nivel, id_territorio, puesto,
       candidato, organizacion, listas, votos, porcentaje
from resultados;

-- Votos y territorios ganados por organizacion, separando dignidad y nivel
create or replace view api_org_nivel
with (security_invoker = true) as
select cod_dignidad,
       nivel,
       organizacion,
       sum(votos)::bigint              as votos,
       count(distinct id_territorio)   as territorios,
       count(*) filter (where puesto = 1) as ganados
from resultados
group by cod_dignidad, nivel, organizacion;

-- Totales para las tarjetas del tablero
create or replace view api_resumen
with (security_invoker = true) as
select cod_dignidad,
       nivel,
       count(*)::int                    as territorios,
       sum(votos_validos)::bigint       as votos_validos,
       sum(sufragantes)::bigint         as sufragantes,
       sum(electores)::bigint           as electores,
       round(avg(participacion), 2)     as participacion,
       sum(actas_pendientes)::bigint    as actas_pendientes
from territorios
group by cod_dignidad, nivel;

grant select on api_mapa_cantones, api_mapa_provincias,
                api_territorios, api_resultados,
                api_org_nivel, api_resumen
  to anon, authenticated;

-- Recargar la cache de PostgREST (Supabase)
notify pgrst, 'reload schema';
