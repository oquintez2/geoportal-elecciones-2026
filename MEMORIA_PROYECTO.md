# MEMORIA DEL PROYECTO — Geoportal Elecciones 2026

Bitácora viva del trabajo. Se actualiza al final de cada sesión o cambio importante.
Complementa a `ARQUITECTURA.md` (qué hay y por qué) y a `FICHA_PROYECTO.md` (datos
locales, fuera de Git).

---

## Estado actual

| Campo | Valor |
|---|---|
| Fecha | 2026-12-09 |
| Fase | Geoportal funcionando en local y subido a GitHub |
| Sitio local | http://localhost:3100 (`next start` en modo producción) |
| Repositorio | https://github.com/oquintez2/geoportal-elecciones-2026 (privado) |
| Base | Supabase `<ref>` (PostgreSQL 17 + PostGIS) |
| Datos cargados | 24 provincias · 221 cantones · 2.609 territorios · 27.690 resultados |
| Salud | `GET /api/estado` → 200, `ok: true`, 222 alcaldías |
| Build | `npm run build` sin errores (Next 16.5.1) |
| Consola del navegador | sin errores |
| Claves en el cliente | ninguna (verificado en `.next/static`) |

---

## Qué se construyó

### 1. Base de datos
- Migración `001_esquema.sql`: tablas `provincias`, `cantones`, `territorios`,
  `resultados`, más `schema_migraciones`. Índices GIST en geometrías y únicos
  naturales (`cod_dignidad, nivel, id_territorio[, puesto]`).
- Migración `002_api_publica.sql`: RLS de solo lectura para `anon`/`authenticated`
  y vistas `api_mapa_cantones`, `api_mapa_provincias`, `api_territorios`,
  `api_resultados`, `api_org_nivel`, `api_resumen`. Recarga de caché de PostgREST.
- Cargador `scripts/cargar.mjs`: lee el GeoPackage con `node:sqlite` (sin GDAL),
  extrae el WKB de cada geometría y la inserta con `ST_GeomFromWKB`. Repetible:
  solo llena tablas vacías.

### 2. Sitio (`web/`)
- Next.js 16 (App Router, Cache Components), React 19, Tailwind 4, Leaflet.
- `src/lib/servidor.ts` — único punto de acceso a la base, `import "server-only"`.
- `/api/panel` — mapas + alcaldes + prefectos + organizaciones + colores (1,6 MB, ~0,8 s).
- `/api/detalle` — candidatos de un cantón o provincia.
- `/api/estado` — salud que lee una tabla real.
- Mapa coroplético por organización ganadora, tooltip, clic a detalle, búsqueda,
  filtro por organización, leyenda y KPIs.

### 3. Verificaciones hechas
- Conexión a Supabase por pooler de sesión (5432).
- API pública con la clave publicable: respuestas 200.
- GeoPackage sin geometrías vacías, sin IDs duplicados, sin `PUESTO` duplicado.
- `tsc --noEmit` limpio y `npm run build` limpio.
- Navegador: alcaldes y prefectos renderizan; detalle de Quito con 10 candidatos;
  filtro por ADN resalta 7 provincias; Galápagos queda gris (sin datos de prefecto).
- Producción (`next start`): salud 200 y sin errores de consola.

---

## Cronología

| Fecha | Paso | Resultado |
|---|---|---|
| 2026-12-09 | Lectura de `LEEME` y `GUIA_GEOPORTAL_A_SENCILLO.md` | Contexto y camino A decidido |
| 2026-12-09 | Inspección del GeoPackage | 3 capas 4326 + 2 tablas; datos limpios |
| 2026-12-09 | Estructura + `.gitignore` + entornos locales | Claves fuera de Git |
| 2026-12-09 | Migraciones + carga | 30.584 filas cargadas, 0 geometrías inválidas |
| 2026-12-09 | API REST verificada | Vistas OK; cantones 0,98 MB / provincias 431 KB |
| 2026-12-09 | Sitio Next.js + Leaflet | Mapa, tablero y detalle funcionando |
| 2026-12-09 | Ajustes de UX | Encuadre sin Galápagos, paleta por vista, leyenda de ganadores |
| 2026-12-09 | Build de producción + prueba local | OK |
| 2026-12-09 | Documentación (`ARQUITECTURA`, `FICHA`, `README`) | — |
| 2026-12-09 | Git local, primer commit | `58b3366` |
| 2026-12-09 | Repositorio en GitHub y push | `oquintez2/geoportal-elecciones-2026` (privado) |

---

## Decisiones y hallazgos

- **Camino A**: datos públicos, edición con QGIS, sin cuentas.
- **«Por organización» solo para prefecto y alcalde**: en CPCCS la organización es
  una categoría, no un partido.
- **Prefecto a nivel PROVINCIA**: la fuente también trae CANTON; sumar duplicaría.
- **113 organizaciones ganan alcaldías**: se colorean las 20 con más victorias por
  vista; el resto, gris («otras organizaciones locales»).
- **Galápagos** no trae resultados de prefecto (23 provincias con datos de 24).
- **Sevilla Don Bosco**: cantón nuevo sin polígono en la cartografía (222 territorios
  de alcalde, 221 con polígono).
- **Parroquias no cargadas**: no hacen falta para este tablero.
- **Next 16 con Cache Components**: las rutas usan `await connection()` para leer en
  tiempo de petición y no en el build.

---

## Archivos clave

```
ARQUITECTURA.md              qué hay y por qué
README.md                    cómo levantar el proyecto
MEMORIA_PROYECTO.md          este archivo
db/migrations/*.sql          esquema y vistas
scripts/{migrar,cargar}.mjs  base de datos
web/src/lib/servidor.ts      acceso a Supabase (server-only)
web/src/app/api/panel        datos del tablero
web/src/components/Mapa.tsx  Leaflet
web/src/components/Geoportal.tsx  tablero
```

---

## Cómo retomar

```bash
cd web && npm run dev -- -p 3100     # desarrollo
cd scripts && node migrar.mjs        # migraciones nuevas
cd scripts && node cargar.mjs        # carga (solo tablas vacías)
```

---

## Pendientes

- [x] Crear el repositorio en GitHub y subir el primer commit.
- [ ] Rotar las claves compartidas por chat antes de publicar.
- [ ] Publicar en Vercel (guía B) y anotar la URL.
- [ ] Tarea que evita la pausa de Supabase a los 7 días.
- [ ] Opcional: parroquias/juntas parroquiales, concejales y CPCCS por provincia.
- [ ] Primer respaldo en `respaldos/` (receta 7.3 de la guía).
