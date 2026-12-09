# Geoportal Elecciones Seccionales 2026 (Ecuador)

Mapa interactivo y tablero de los resultados preliminares del CNE del 29 de noviembre
de 2026: **alcaldes por cantón**, **prefectos por provincia** y **resultados por
organización política**.

- Sitio: Next.js 16 (App Router) + Leaflet + Tailwind 4.
- Base: PostgreSQL + PostGIS (Supabase), lectura pública con RLS.
- Datos: GeoPackage del CNE cargado tal cual (provincias, cantones, territorios, resultados).
- El navegador nunca recibe claves: las consultas pasan por el servidor.

## Estructura

```
db/migrations/   Esquema y vistas públicas (SQL numerado)
scripts/         Migrador y cargador del GeoPackage (Node)
web/             El sitio
```

## Puesta en marcha

1. Copiar las variables a `web/.env.local` (ver `web/.env.example`):

   ```
   SUPABASE_URL=https://<ref>.supabase.co
   SUPABASE_PUBLISHABLE_KEY=<clave-publicable>
   ```

2. Aplicar migraciones y cargar datos (necesita `DATABASE_URL` en `.env.supabase`):

   ```bash
   cd scripts
   npm install
   node migrar.mjs
   node cargar.mjs
   ```

3. Levantar el sitio:

   ```bash
   cd web
   npm install
   npm run dev -- -p 3100
   ```

   Abrir http://localhost:3100

## Rutas

| Ruta | Qué entrega |
|---|---|
| `/api/panel` | mapas, ganadores, organizaciones y totales |
| `/api/detalle?dignidad=18&id=CAN-60` | candidatos del territorio |
| `/api/estado` | salud de la base |

## Fuente

CNE — https://elecciones.cne.gob.ec/ · Resultados preliminares, corte 1 dic 2026.
