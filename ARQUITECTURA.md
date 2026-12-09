# ARQUITECTURA — Geoportal Elecciones 2026

## Qué es

Geoportal de resultados preliminares de las elecciones seccionales y CPCCS de Ecuador
(29 de noviembre de 2026), con mapa interactivo y tablero: ganadores por cantón
(alcaldes), por provincia (prefectos) y resultados por organización política.

- Datos: CNE — https://elecciones.cne.gob.ec/ (corte 1 dic 2026, 08:15).
- Camino elegido: **A (sencillo)**. Datos públicos, edición técnica con QGIS,
  sin cuentas ni datos reservados.
- Estado: funciona en local (`http://localhost:3100`) y está listo para publicar.

## Piezas

```
sesion3_elecciones/
├── capas/                 GeoPackage y CSV originales (no van a Git)
├── db/migrations/         SQL numerado (001 esquema, 002 API pública)
├── scripts/               Migrador y cargador en Node (node:sqlite + pg)
├── web/                   Sitio Next.js 16 + Leaflet + Tailwind 4
├── respaldos/             Fuera de Git
└── ARQUITECTURA.md
```

- **Base:** PostgreSQL 17 + PostGIS (Supabase, proyecto `<ref>`).
- **Proyección:** EPSG:4326 en todo (solo se muestra; no hay mediciones métricas).
- **Sin variables `NEXT_PUBLIC_`.** La clave publicable se usa solo en el servidor.

## Base de datos

Tablas (todas con RLS de solo lectura para `anon`):

| Tabla | Filas | Contenido |
|---|---|---|
| `provincias` | 24 | polígonos, `id_territorio` (PRO-xx) |
| `cantones` | 221 | polígonos, `id_territorio` (CAN-xxx) |
| `territorios` | 2.609 | resumen por territorio y dignidad (ganador, 2.º, participación, actas) |
| `resultados` | 27.690 | una fila por candidato/lista (fuente del detalle) |

Vistas que consume el sitio (`db/migrations/002_api_publica.sql`):

| Vista | Uso |
|---|---|
| `api_mapa_cantones` / `api_mapa_provincias` | geometría como JSON (4-5 decimales) |
| `api_territorios` | ganador y totales por territorio |
| `api_resultados` | candidatos de un territorio (detalle) |
| `api_org_nivel` | votos, territorios y victorias por organización |
| `api_resumen` | tarjetas del tablero |

La geometría se decodifica del GeoPackage (WKB) y se inserta con `ST_GeomFromWKB`.
El cargador es repetible: **solo llena tablas vacías** (no pisa ediciones de QGIS).

## Sitio

- `web/src/lib/servidor.ts` — único lugar que conoce la base; `import "server-only"`.
- `web/src/app/api/panel/route.ts` — un solo GET con mapas + ambas dignidades + colores.
- `web/src/app/api/detalle/route.ts` — candidatos de un cantón o provincia.
- `web/src/app/api/estado/route.ts` — salud (lee una tabla real).
- `web/src/components/Mapa.tsx` — Leaflet, coropletas por organización ganadora.
- `web/src/components/Geoportal.tsx` — tablero, ranking, organizaciones y detalle.

Las rutas usan `await connection()` para leer en tiempo de petición (Cache Components
de Next 16 no las prerenderiza en el build).

## Decisiones (con fecha)

- **2026-12-09 · Camino A.** Público, sin login, edición con QGIS. Preguntas 2 y 3 = no.
- **2026-12-09 · Solo alcaldes y prefectos para «por organización».** En CPCCS la
  «organización» es una categoría («REPRESENTANTES MUJERES», etc.), no un partido.
- **2026-12-09 · Prefectos a nivel PROVINCIA.** La fuente trae también CANTON; sumar
  ambos niveles duplicaría votos.
- **2026-12-09 · Paleta por vista.** Hay 113 organizaciones ganadoras de alcaldías
  (muchos movimientos locales). Se colorean las 20 con más victorias; el resto va en
  gris («otras organizaciones locales»).
- **2026-12-09 · Encuadre sin Galápagos.** Sus islas alejan el continente; se puede
  navegar hasta ellas. Galápagos no trae resultados de prefecto.
- **2026-12-09 · No se cargaron parroquias.** No hacen falta para alcaldes/prefectos.
- **2026-12-09 · Datos sin geometría.** Circunscripciones, total nacional y exterior
  están en las tablas pero no tienen polígono (no se dibujan).

## Comandos

```bash
cd scripts && npm install
node migrar.mjs          # aplica migraciones nuevas
node cargar.mjs          # carga el GeoPackage (solo tablas vacías)

cd web && npm install
npm run dev -- -p 3100   # local
npm run build            # verificación de publicación
```

Variables del servidor (solo nombres): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.
En local van en `web/.env.local`; en Vercel, como Environment Variables.

## Pendientes

- Publicar en Vercel (guía B) y fijar la URL en `FICHA_PROYECTO.md`.
- Rotar las claves que se compartieron por chat antes de publicar.
- Opcional: capa de parroquias y juntas parroquiales (dignidad 22).
- Opcional: concejales (dignidades 19-21) y CPCCS por provincia.
- Tarea que evita la pausa de Supabase a los 7 días (guía B, sección 1).
