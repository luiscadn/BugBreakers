# Panel de entidades · Alerta Dengue

Panel web para secretarías de salud: mapa de riesgo de Colombia por niveles, ranking de prioridad, estadísticas, gestión de reportes y serie del municipio.

Stack: React + Vite + TypeScript, react-router, TanStack Query, MapLibre GL + deck.gl (mapa) y Recharts. Pruebas con Vitest (`npm test`).

## Cómo se corre

```bash
cd frontend/panel
npm install
npm run dev        # http://localhost:5174
npm run build      # revisa tipos y genera dist/
npm test           # Vitest: lógica del mapa (colores, terciles, ranking, indicadores, CSV)
```

La URL de la API se configura con `VITE_API_URL` (ver `.env.example`; por defecto `http://localhost:8000`). El mapa la usa; si no responde, cae a un archivo de respaldo y lo dice en pantalla.

## Qué hay

| Ruta | Pantalla | Estado |
| --- | --- | --- |
| `/mapa` | Mapa nacional y ranking (P1) | Conectado a `GET /v1/mapa/nacional` |
| `/login` | Inicio de sesión | Listo: `POST /v1/auth/login`; todas las demás rutas exigen sesión |
| `/estadisticas` | Estadísticas por zona (P2) | Listo: resumen, gráfica y tabla por semana |
| `/reportes` | Gestión de reportes (P3) | Listo: mapa por zonas de ~1 km, filtros, paginación y cambio de estado con motivo |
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

## Mapa nacional

Visor con el diseño del de DataBridge Hack (guía en `docs/mapa_nacional.md`): panel lateral oscuro y mapa a la derecha. MapLibre dibuja el mapa base (estilo oscuro de CARTO, sin clave; sin internet, fondo plano) y deck.gl las capas. Código en `src/features/ranking-mapa/`: `RankingMapaPage.tsx` (pantalla), `capasDeck.ts` (capas), `logica.ts` (cálculos con prueba) y `datosMapa.ts` (carga).

- **Dos versiones del mapa que no se mezclan** (pestañas arriba del panel lateral):
  - **Datos reales** (marco verde azulado): casos notificados al SIVIGILA. Casos del año, recientes, por 100 mil, semanas sobre el canal endémico (el método actual) y años con brote. Solo aquí están las columnas 3D y la concentración de casos.
  - **Predicción del modelo** (marco violeta): nivel del Modelo A y riesgo comparado, con un recuadro de fiabilidad que compara las métricas de prueba con las metas de `docs/metas_modelo_a.md`.
  - Cada vista tiene su sello en el mapa, sus indicadores, su leyenda y su bloque en la ficha. El tooltip marca "Dato real" o "Estimación". El CSV antepone `real_` o `modelo_` a cada columna. Lo que no es ni lo uno ni lo otro (población, altitud, agua, inundaciones, centros, comunas) va como "Territorio" en las dos.
- **Datos:** `GET /v1/mapa/nacional` (contrato 3.0), con bloques `observado`, `modelo`, `contexto` y `comunidad` por municipio. Si la API no responde, solo queda la vista de datos reales, con los casos de 2024 de `public/demo/casos_2024.json` y un aviso.
- **Ámbito:** todo el país o un departamento (selector, migas o clic). Indicadores, ranking, terciles y descarga se calculan sobre lo visible.
- **Color del mapa:** depende de la vista. El riesgo comparado reparte la probabilidad en tercios entre los municipios visibles, porque el modelo pone casi todo en alto. Los casos usan una rampa por posición, porque están muy concentrados; semanas y años usan escala fija (0 a 4 y 0 a 5).
- **Capas:** municipios, límites y nombres de departamentos, columnas 3D (altura = raíz de los casos del año), concentración de casos recientes (calor), inundaciones y crecientes de la UNGRD (`geo/agua.geojson`), hospitales y clínicas de OSM (`geo/centros_salud.geojson`) y comunas de la ciudad elegida coloreadas por población.
- **Ficha del municipio:** riesgo, casos, incidencia, años con brote, población, altitud, calidad del agua (IRCA en palabras), inundaciones, centros, señales de la app (ocultas si son de 1 a 4) y clima de las últimas 2 semanas de NASA POWER (`/v1/clima/{cod}/reciente`, en vivo).
- **Comunas:** al elegir una de las 53 ciudades con comunas, el mapa baja al casco urbano. Muestra población expuesta, no riesgo; las señales por comuna son simuladas y van rotuladas.
- **Recorrido guiado:** 4 pasos, primero con datos reales (dónde hubo dengue → el canal endémico avisa tarde) y luego con la predicción (qué estima el modelo y cuán fiable es → dentro de Tuluá), con cámara, vista, color y capas de cada paso.
- **Descarga:** lista del ámbito en CSV con `;` y coma decimal, ordenada por el color elegido.
- `npm run dev`: MapLibre está excluido del preempaquetado de Vite (`vite.config.ts`); si no, su worker no carga.
- El mapa se descarga aparte (`React.lazy`, unos 570 kB comprimidos) para que el login no lo cargue.

## Detalles del mapa

- El municipio elegido queda resaltado y el ranking lateral se puede pulsar: hace lo mismo que el clic en el mapa.
- Al pasar el cursor se ve el valor y lo que significa; los rótulos dan el puesto en el ranking dentro del departamento.
- El mapa no se sale de Colombia y tiene escala, brújula e inclinación (para las columnas 3D).
- El aviso de arriba dice cuándo el modelo pone más del 80 % de lo visible en alto y sugiere el riesgo comparado.

## Mapa de reportes

En `src/features/gestion-reportes/`: `MapaReportes.tsx` (mapa) y `celdas.ts` (agrupación, con prueba en `src/tests/celdas.test.ts`).

- Cada reporte se dibuja como su celda `celda_geo` (lat y lon redondeadas a 2 decimales, unos 1,1 km), nunca como un punto exacto. Se agrupan por celda.
- Color: el estado que más pide acción en la zona (recibido > verificado > atendido > descartado). De lejos se ve un marcador en el centro de la celda, porque la celda mide menos de un píxel; al acercar se ve el cuadro.
- El mapa usa los mismos filtros de estado y tipo que la lista y pide hasta 200 reportes (el máximo de la API); si hay más, lo dice. Los reportes sin zona solo salen en la lista.
- Clic en una zona: la lista muestra solo los reportes de esa celda, sin paginar; «Ver todos» vuelve a la lista paginada. Cambiar un estado actualiza mapa y lista.
- Fondo claro de CARTO (Positron, sin clave); sin internet, fondo plano. Se descarga aparte (`React.lazy`).

## Decisiones

- **MapLibre + deck.gl en lugar de Leaflet** (4-dic, acordado con María Juliana): permite columnas 3D, mapa de calor y miles de puntos (3.333 centros) sin trabarse, como el visor de DataBridge.
- **Una sola llamada para el mapa** (`/v1/mapa/nacional`): el panel suma los departamentos y calcula terciles en el navegador, así cambiar de color o de departamento no pide nada a la API.
- **Toda la carga de datos del mapa está en `datosMapa.ts`** y los cálculos en `logica.ts`, con prueba.
- **El color nunca va solo:** cada nivel lleva su texto en la leyenda, la ficha y el ranking.
- **Por debajo del municipio no se muestra riesgo predicho,** porque no hay casos públicos por comuna. Ese nivel muestra señales agregadas de la app.
- **Fondo oscuro de CARTO en estilo vectorial (GL),** que no pide clave (las teselas raster sí); si no carga en 4 s, fondo plano.
- **Etiqueta "Moderado"** para el nivel `medio`; en la API y en los contratos el valor sigue siendo `medio`.

## Qué falta

- Con los umbrales actuales del Modelo A, el 99 % de los municipios sale en alto; por eso el recorrido usa el riesgo comparado. Cuando Carol cambie umbrales, recalcular las predicciones.
- El mapa se revisó en Edge sin interfaz contra la API local con Supabase (capturas de los 4 pasos); falta revisarlo en un celular.
- Las señales de la comunidad por comuna siguen saliendo de un archivo simulado; la API aún no agrega por comuna.
- Despliegue en Render (y que Render tenga `/v1/mapa/nacional`).
- El login y la serie se probaron contra la API local por HTTP (login, permisos, forma de los datos) y compilando; falta revisarlos a ojo en el navegador.
