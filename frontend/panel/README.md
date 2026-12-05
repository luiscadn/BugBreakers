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

La URL de la API se configura con `VITE_API_URL` (ver `.env.example`; por defecto `http://localhost:8000`). El mapa la usa; si no responde, cae a un archivo de respaldo y lo dice en pantalla.

## Qué hay

| Ruta | Pantalla | Estado |
| --- | --- | --- |
| `/mapa` | Mapa por niveles y ranking (P1) | Conectado a `GET /v1/mapa/riesgo` |
| `/login` | Inicio de sesión | Listo: `POST /v1/auth/login`; todas las demás rutas exigen sesión |
| `/estadisticas` | Estadísticas por zona (P2) | Listo: resumen, gráfica y tabla por semana |
| `/reportes` | Gestión de reportes (P3) | Listo: filtros, paginación y cambio de estado con motivo |
| `/municipio/:cod` | Serie del municipio (P4) | Listo: casos, canal endémico, predicción y señales |
| `/exportar` | Exportar CSV (P5) | Listo: descarga con la sesión del usuario |

Carpetas: `src/features/<pantalla>/` por funcionalidad y `src/shared/` para lo común (`Layout`, cliente `api.ts`).

## Despliegue en Render (Static Site)

- **Servicio:** `alerta-dengue-panel`, definido en `render.yaml` de la raíz. El nombre importa: la API acepta por CORS los dominios `https://alerta-dengue-*.onrender.com`.
- **Root directory:** `frontend/panel` · **Build:** `npm ci && npm run build` · **Publish:** `dist`.
- **Reescritura a `index.html`:** está en `render.yaml` y también en `public/_redirects`, para que las rutas del panel funcionen al recargar.
- **API:** la variable de entorno `VITE_API_URL=https://alerta-dengue-api.onrender.com` va en el servicio de Render (ya está en `render.yaml`). Se lee al compilar: si se cambia, hay que volver a desplegar. En desarrollo sigue siendo `http://localhost:8000`, para no escribir en producción por accidente.
- **Usuario de demostración:** `demo@alertadengue.co`, creado en producción con `python -m app.features.panel.demo --usuario …` (ver `backend/README.md`). Solo ve Cali, Tuluá y Bucaramanga, con datos rotulados como simulados.

## Marca

El logo está en `public/marca/logo.svg` y se usa en la barra, el login y el ícono de la pestaña. El color principal del panel (`#02484B`) sale del logo.

## Verlo con datos en local

Sin la API, solo se ve el login. Para levantarla con datos de demostración (base SQLite local, no toca producción):

```bash
cd backend
pip install -r requirements.txt
python -m app.features.panel.demo --usuario demo@alertadengue.co "<clave de 10+>"
uvicorn app.main:app --port 8000
```

Luego `npm run dev` y entrar con ese usuario. Todo lo de demostración sale rotulado **Simulado**.

## Sesión

- La sesión (token, rol y municipios) se guarda en `sessionStorage`: se borra al cerrar la pestaña.
- Si la API responde `401`, el panel cierra la sesión y vuelve al login. Al salir se vacía la caché de consultas.
- Una entidad solo puede elegir sus municipios en la serie; pedir otro da `403` en la API.

## Mapa por niveles

- **País → departamento → ciudad.** Clic en un departamento muestra sus municipios; clic en un municipio abre su ficha, y si es una de las 53 ciudades con comunas o localidades, baja a ese nivel.
- **País y departamento:** los valores vienen de `GET /v1/mapa/riesgo`. Se elige qué pintar con los botones sobre el mapa:
  - **Riesgo de brote:** el nivel que devuelve la API (umbrales del Modelo A). Con el modelo falso sale rotulado como simulado y va de último, porque no distingue zonas.
  - **Riesgo comparado:** la misma probabilidad del modelo, repartida en tercios entre las zonas visibles. Existe porque el Modelo A pone casi todo el país en «alto» y así el mapa no ayuda a priorizar; la leyenda aclara que no son los niveles del modelo.
  - **Casos recientes** y **casos por 100 mil habitantes:** últimas 4 semanas publicadas, por terciles de las zonas visibles.
  - **Respaldo:** si la API no responde o está vacía, se pintan los casos de 2024 de `public/demo/casos_2024.json` con un aviso.
- **Ciudad (comunas):** no hay riesgo predicho. Se pinta la **población expuesta** (personas del Censo 2018, que vienen en `comunas.geojson`) o las señales de la comunidad (reportes y cuestionarios de 7 días), que son **datos simulados** y van rotulados así. Un grupo con menos de 5 registros sale como "pocos datos".
- **Polígonos:** `public/geo/*.geojson`, que publica el pipeline (contrato 7 de `docs/contratos.md`).
- **Valores:** `public/demo/*.json`, generados con:

```bash
python scripts/download_data.py --only sivigila_2022_2024   # desde la raíz, si no están los datos
python frontend/panel/scripts/preparar_mapa_demo.py
```

## Detalles del mapa

- La zona elegida queda resaltada y el ranking lateral se puede pulsar: hace lo mismo que el clic en el mapa.
- Al pasar el cursor se ve el nivel y el valor; la leyenda dice cuántas zonas hay en cada nivel.
- El mapa no se aleja ni se sale de Colombia.
- La capa de riesgo explica qué significa (brote en 2 a 4 semanas, no es declaración oficial) y avisa si hay zonas sin predicción.

## Decisiones

- **Toda la carga de datos del mapa está en `datosMapa.ts`.** Cuando exista `GET /v1/mapa/riesgo` (contrato 3.1), solo cambia ese archivo.
- **El color nunca va solo:** cada nivel lleva su texto en la leyenda, la ficha y el ranking; "sin datos" lleva además una trama de líneas.
- **Por debajo del municipio no se muestra riesgo predicho,** porque no hay casos públicos por comuna. Ese nivel muestra señales agregadas de la app.
- **Fondo de OpenStreetMap en gris y aclarado con CSS,** para que los colores del coroplético se lean bien. Se descartó el fondo claro de CARTO porque ahora exige clave de API.
- **Etiqueta "Moderado"** para el nivel `medio`; en la API y en los contratos el valor sigue siendo `medio`.

## Qué falta

- El Modelo A real: hasta que esté, la capa de riesgo sale como simulada. `nivelPorProbabilidad` (`niveles.ts`) quedó sin usar: el nivel lo da la API.
- La conexión con la API se probó con las pruebas del backend y compilando el panel, no en el navegador contra una API con datos.
- Las señales de la comunidad por comuna siguen saliendo de un archivo simulado; la API aún no agrega por comuna.
- Pruebas con Vitest y despliegue en Render.
- El mapa de reportes (P3 pedía lista y mapa): solo está la lista.
- El login y la serie se probaron contra la API local por HTTP (login, permisos, forma de los datos) y compilando; falta revisarlos a ojo en el navegador.
