# Panel de entidades · Alerta Dengue

Panel web para secretarías de salud: mapa de riesgo de Colombia por niveles, ranking de prioridad, estadísticas, gestión de reportes y serie del municipio.

Stack: React + Vite + TypeScript, react-router, TanStack Query, react-leaflet y Recharts.

## Cómo se corre

```bash
cd frontend/panel
npm install
npm run dev        # http://localhost:5174
npm run build      # revisa tipos y genera dist/
```

La URL de la API se configura con `VITE_API_URL` (ver `.env.example`). Hoy el mapa no la usa todavía.

## Qué hay

| Ruta | Pantalla | Estado |
| --- | --- | --- |
| `/mapa` | Mapa por niveles y ranking (P1) | Funciona con datos provisionales |
| `/login` | Inicio de sesión | Pendiente |
| `/estadisticas` | Estadísticas por zona (P2) | Pendiente |
| `/reportes` | Gestión de reportes (P3) | Pendiente |
| `/municipio/:cod` | Serie del municipio (P4) | Pendiente |
| `/exportar` | Exportar CSV (P5) | Pendiente |

Carpetas: `src/features/<pantalla>/` por funcionalidad y `src/shared/` para lo común (`Layout`, cliente `api.ts`).

## Mapa por niveles

- **País → departamento → ciudad.** Clic en un departamento muestra sus municipios; clic en un municipio abre su ficha, y si es una de las 53 ciudades con comunas o localidades, baja a ese nivel.
- **País y departamento:** se pintan los casos de dengue notificados en 2024 (SIVIGILA), en tres niveles por terciles de las zonas visibles, más "sin casos notificados" con trama.
- **Ciudad (comunas):** se pintan señales de la comunidad (reportes y cuestionarios de 7 días). Son **datos simulados** y van rotulados así. Un grupo con menos de 5 registros sale como "pocos datos".
- **Polígonos:** `public/geo/*.geojson`, que publica el pipeline (contrato 7 de `docs/contratos.md`).
- **Valores:** `public/demo/*.json`, generados con:

```bash
python scripts/download_data.py --only sivigila_2022_2024   # desde la raíz, si no están los datos
python frontend/panel/scripts/preparar_mapa_demo.py
```

## Decisiones

- **Toda la carga de datos del mapa está en `datosMapa.ts`.** Cuando exista `GET /v1/mapa/riesgo` (contrato 3.1), solo cambia ese archivo.
- **El color nunca va solo:** cada nivel lleva su texto en la leyenda, la ficha y el ranking; "sin datos" lleva además una trama de líneas.
- **Por debajo del municipio no se muestra riesgo predicho,** porque no hay casos públicos por comuna. Ese nivel muestra señales agregadas de la app.
- **Fondo de OpenStreetMap en gris y aclarado con CSS,** para que los colores del coroplético se lean bien. Se descartó el fondo claro de CARTO porque ahora exige clave de API.
- **Etiqueta "Moderado"** para el nivel `medio`; en la API y en los contratos el valor sigue siendo `medio`.

## Qué falta

- Probabilidad del Modelo A: la ficha dice "pendiente". Los cortes 0,20 y 0,50 ya están en `nivelPorProbabilidad` (`niveles.ts`), sin usar.
- Los niveles son por casos absolutos, no por incidencia: los municipios grandes salen siempre en alto.
- La fecha del dato está escrita a mano en el script (`shortcut` marcado en el código).
- Vulnerabilidad y población expuesta por comuna (pobreza multidimensional y grilla del DANE).
- Login, protección de rutas, las otras cinco pantallas, pruebas con Vitest y despliegue en Render.
