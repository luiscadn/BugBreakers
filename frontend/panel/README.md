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
| `/resumen` | Resumen: indicadores, señales, niveles, municipios prioritarios y reportes recientes | Listo; es la pantalla de entrada |
| `/mapa` | Mapa nacional y ranking (P1) | Conectado a `GET /v1/mapa/nacional` |
| `/login` | Inicio de sesión | Listo: `POST /v1/auth/login`; todas las demás rutas exigen sesión |
| `/estadisticas` | Estadísticas por zona (P2) | Listo: resumen, gráfica y tabla por semana |
| `/reportes` | Gestión de reportes (P3) | Listo: mapa por zonas de ~1 km, filtros, paginación y cambio de estado con motivo |
| `/municipio/:cod` | Serie del municipio (P4) | Listo: casos, canal endémico, predicción y señales |
| `/exportar` | Exportar CSV (P5) | Listo: descarga con la sesión del usuario |

Carpetas:

- `src/features/<pantalla>/`: una carpeta por pantalla, con su página y su lógica.
- `src/shared/`: lo común que no es visual (`api.ts`, `sesion.tsx`, `municipios.ts`, `FiltroZona.tsx`, `Layout.tsx`).
- `src/shared/ui/`: componentes visuales reutilizables, cada uno con su CSS al lado.
- `src/index.css`: solo la base (fuente, mensajes, filtros, login) y los estilos del visor del mapa.

### Componentes de `src/shared/ui/`

| Componente | Para qué |
| --- | --- |
| `tokens.css` | Variables de diseño: colores de marca, niveles de riesgo, radios y sombras. Nada más define colores |
| `BarraNavegacion`, `BuscadorMunicipio` | Barra superior con marca, secciones, buscador, exportar y salir |
| `Pagina` | Marco de cada pantalla: título, descripción y acciones; trae las rejillas comunes |
| `Tarjeta` | Contenedor blanco con título, descripción y acción; `relleno={false}` para tablas |
| `Indicador` | Cifra destacada con ícono, etiqueta y nota |
| `EtiquetaNivel`, `Etiqueta` | Nivel de riesgo en palabras con su color; estados con borde |
| `Progreso` | Barra de 0 a 1 con el porcentaje escrito |
| `Tabla` | Tabla con encabezados en mayúsculas pequeñas y desplazamiento horizontal |
| `Boton.css` | Clases `btn btn-primario / btn-secundario / btn-lima / btn-chico`, para `<button>` y `<Link>` |
| `Icono` | Íconos de línea en un solo archivo |
| `Simulado` | Etiqueta obligatoria junto a todo dato de demostración |

Todas las pantallas menos el mapa usan estos componentes. **Deuda conocida:** el visor del mapa (unas 550 líneas) sigue en una sola página con sus estilos en `index.css`; lo siguiente a extraer sería su ficha del municipio, su leyenda y su ranking. Los filtros y el formulario de cambio de estado aún usan clases de `index.css`.

## Barra y perfil

- Secciones: Mapa (`/resumen`), Municipios, Estadísticas y Reportes. La actual lleva una barra verde en el borde inferior.
- La lupa abre el buscador de municipios; «Exportar» lleva a la descarga de estadísticas.
- **Menú de perfil** (`shared/ui/MenuPerfil.tsx`): avatar con iniciales y nombre sacados del correo. Al abrirlo muestra correo, rol, municipios asignados agrupados por departamento (cuántos en total; los nombres si son 4 o menos por departamento y, si no, el conteo con «Ver la lista completa», para que una gobernación con 40 municipios no llene el menú; `porDepartamento`, prueba en `src/tests/perfil.test.ts`), o «Todos los municipios» para administración, hasta cuándo dura la sesión y «Salir». Se cierra con Esc y al hacer clic o enfocar fuera; usa `aria-expanded`.

## Reportes

- **Hero e indicadores:** totales reales por estado (`GET /v1/panel/reportes?estado=…&tamano=1`). La ilustración (`public/marca/reportes-hero.jpg`) se recorta por CSS a la trabajadora con el mapa, porque el resto de la imagen trae textos sueltos del generador.
- **Filtros:** estado («Recibido» por defecto), tipo y municipio van a la API (`cod`); zona, celda del mapa y texto se resuelven en el navegador. Los activos se ven como etiquetas que se pueden quitar una a una.
- **Zona:** con un municipio elegido se listan sus comunas (`geo/comunas.geojson`). Un reporte cae en una comuna si el centro de su celda de ~1 km está dentro del polígono (`zona.ts`).
- **Atajo conocido (`shortcut:` en el código):** se cargan los 200 reportes más recientes del filtro, que es el máximo de la API, y la página, la zona y la búsqueda trabajan sobre esos. Si hay más, la pantalla lo dice.
- **Detalle y cambio de estado:** el cajón lateral (`CajonReporte.tsx`) muestra el reporte y pide el motivo obligatorio; las acciones rápidas de la lista abren el cajón con el estado ya elegido. Al guardar sale un aviso.
- **Descargar CSV:** los reportes visibles, con su zona y la columna `simulado`.

## Despliegue en Render (Static Site)

- **Servicio:** `alerta-dengue-panel`, definido en `render.yaml` de la raíz. El nombre importa: la API acepta por CORS los dominios `https://alerta-dengue-*.onrender.com`.
- **Root directory:** `frontend/panel` · **Build:** `npm ci && npm run build` · **Publish:** `dist`.
- **Reescritura a `index.html`:** está en `render.yaml` y también en `public/_redirects`, para que las rutas del panel funcionen al recargar.
- **API:** la variable de entorno `VITE_API_URL=https://alerta-dengue-api.onrender.com` va en el servicio de Render (ya está en `render.yaml`). Se lee al compilar: si se cambia, hay que volver a desplegar. En desarrollo sigue siendo `http://localhost:8000`, para no escribir en producción por accidente.
- **Usuarios de demostración:** `demo@alertadengue.co` (administrador, todo el país), `gobernacion.valle@…` y `gobernacion.santander@…` (todo su departamento) y `secretaria.cali@…` y `secretaria.tulua@…` (un municipio). Se crean con `python -m app.features.panel.demo --usuarios-prueba …` (ver `backend/README.md`). Los datos de demostración salen rotulados como simulados.
- **Descargas:** la página Exportar baja Excel (`/v1/panel/exportar.xlsx`) o CSV. La lista del mapa y la tabla de reportes también se bajan en los dos formatos; el Excel se arma en el navegador con `write-excel-file` (`src/shared/xlsx.ts`), que se carga solo al pulsar el botón.
- **Mapa de reportes:** un recuadro dice cuántas zonas y reportes hay y lista las cinco zonas con más reportes por verificar. Al elegir una (en la lista o en el mapa), el mapa se acerca, la lista de abajo se filtra y el recuadro muestra el detalle por estado y tipo.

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

Visor con el diseño del de DataBridge Hack (guía en `docs/mapa_nacional.md`): panel lateral y mapa a la derecha, con la paleta del logo en tema claro. MapLibre dibuja el mapa base (estilo claro «positron» de CARTO, sin clave; sin internet, fondo plano) y deck.gl las capas. Código en `src/features/ranking-mapa/`: `RankingMapaPage.tsx` (pantalla), `capasDeck.ts` (capas), `logica.ts` (cálculos con prueba) y `datosMapa.ts` (carga).

- **Dos versiones del mapa que no se mezclan** (pestañas arriba del panel lateral):
  - **Datos reales** (marco verde azulado): casos notificados al SIVIGILA. Casos del año, recientes, por 100 mil, semanas sobre el canal endémico (el método actual) y años con brote. Solo aquí están las columnas 3D y la concentración de casos.
  - **Predicción del modelo** (marco violeta): nivel del Modelo A y riesgo comparado, con un recuadro de fiabilidad que compara las métricas de prueba con las metas de `docs/metas_modelo_a.md`.
  - Cada vista tiene su sello en el mapa, sus indicadores, su leyenda y su bloque en la ficha. El tooltip marca "Dato real" o "Estimación". El CSV antepone `real_` o `modelo_` a cada columna. Lo que no es ni lo uno ni lo otro (población, altitud, agua, inundaciones, centros, comunas) va como "Territorio" en las dos.
- **Datos:** `GET /v1/mapa/nacional` (contrato 3.0), con bloques `observado`, `modelo`, `contexto` y `comunidad` por municipio. Si la API no responde, solo queda la vista de datos reales, con los casos de 2024 de `public/demo/casos_2024.json` y un aviso.
- **Ámbito:** todo el país o un departamento (selector, migas o clic). Indicadores, ranking, terciles y descarga se calculan sobre lo visible.
- **Según el rol:** una entidad ve a detalle solo sus municipios (`sesion.municipios`; regla en `municipiosPropios` de `logica.ts`, prueba en `src/tests/logica.test.ts`). El mapa abre con todos sus municipios encuadrados juntos (zoom máximo 9, con los vecinos en gris de contexto); entrar directo a uno lo llenaba de un solo color y parecía vacío. Sus municipios se pintan con la escala del país (la leyenda dice «por posición en el país»): con 1 a 3 municipios, una escala propia los dejaba del mismo color. El selector «Municipio» lista todos los suyos, aunque estén en otro departamento, para saltar entre ellos; «Todos mis municipios» los encuadra juntos. El selector de departamento solo lista sus departamentos. Los demás municipios van en gris de contexto, sin clic, ficha ni tooltip, y no entran en el ranking, los indicadores, el CSV ni las capas de centros e inundaciones. El administrador ve todo. En los pasos 1 y 2 del recorrido se ve el país entero; los pasos 3 y 4 bajan al municipio propio con mayor probabilidad (Valle y Tuluá para el administrador).
- **Color del mapa:** depende de la vista. El riesgo comparado reparte la probabilidad en tercios entre los municipios visibles, porque el modelo pone casi todo en alto. Los casos usan una rampa por posición, porque están muy concentrados; semanas y años usan escala fija (0 a 4 y 0 a 5).
- **Capas:** municipios, límites y nombres de departamentos, columnas 3D (altura = raíz de los casos del año), concentración de casos recientes (calor), inundaciones y crecientes de la UNGRD (`geo/agua.geojson`), hospitales y clínicas de OSM (`geo/centros_salud.geojson`) y comunas de la ciudad elegida coloreadas por población.
- **Ficha del municipio:** riesgo, casos, incidencia, años con brote, población, altitud, calidad del agua (IRCA en palabras), inundaciones, centros, señales de la app (ocultas si son de 1 a 4) y clima de las últimas 2 semanas de NASA POWER (`/v1/clima/{cod}/reciente`, en vivo).
- **Comunas:** al elegir una de las 53 ciudades con comunas, el mapa baja al casco urbano. Muestra población expuesta, no riesgo; las señales por comuna son simuladas y van rotuladas.
- **Recorrido guiado:** 4 pasos, primero con datos reales (dónde hubo dengue → el canal endémico avisa tarde) y luego con la predicción (qué estima el modelo y cuán fiable es → dentro de Tuluá), con cámara, vista, color y capas de cada paso.
- **Descarga:** lista del ámbito en CSV con `;` y coma decimal, ordenada por el color elegido.
- `npm run dev`: MapLibre está excluido del preempaquetado de Vite (`vite.config.ts`); si no, su worker no carga.
- El mapa se descarga aparte (`React.lazy`, unos 570 kB comprimidos) para que el login no lo cargue.

## Paleta y usabilidad del visor

**Paleta** (la del logo y la del resto del panel):

- Interfaz: verde azulado `#02484B` para acciones y títulos, menta `#CAE7E1` para lo activo o al pasar el cursor, crema `#FCF8F1` de fondo.
- Riesgo: bajo `#A8D5BA`, moderado `#F4D35E`, alto `#D95335`, sin datos `#D5DBDE`. Verde-amarillo-rojo se usa **solo** para riesgo.
- Casos, incidencia, años con brote y población por comuna: un solo tono, del menta al verde azulado, para que no se lean como riesgo.
- Inundaciones en azul y hospitales en morado, que no chocan con los colores anteriores.

**Usabilidad** (heurísticas de Nielsen aplicadas):

| Heurística | Qué se hizo |
| --- | --- |
| Estado del sistema visible | Aviso «Cargando el mapa…» sobre el mapa mientras llegan los datos |
| Lenguaje del usuario | Sin siglas en la ficha: «Calidad del agua», «Hospitales y clínicas», «Código DANE», «Señales de la app (7 días)» |
| Control y libertad | La ficha se cierra con ✕; Esc deshace un paso (recorrido → comuna → municipio → país); botón «Restablecer vista» |
| Consistencia | Mismos colores y botones que el resto del panel; tuteo en todos los textos |
| Prevención y recuperación de errores | El aviso de «casi todo en alto» trae el botón «Ver riesgo comparado»; los errores dicen qué pasó y qué hacer |
| Reconocer antes que recordar | «¿Cómo leer este mapa?» siempre a mano; pista cuando no hay municipio elegido; leyenda fija |
| Accesibilidad | Foco visible con teclado; el nivel de riesgo va en una etiqueta con texto oscuro, no en texto de color |

Falta revisarlo a ojo en el navegador (contraste real sobre el mapa base y tamaños en pantallas pequeñas).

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

### Corrección del 5-dic: mapas en blanco en el panel desplegado (causa real)

- **Causa:** MapLibre 6 carga su worker desde `maplibre-gl-worker.mjs`, un archivo aparte. `npm run dev` lo encuentra, pero `npm run build` no lo copiaba a `dist/`. En Render el worker fallaba ("Worker failed to load"), el fondo de CARTO nunca se dibujaba y los dos mapas quedaban en blanco. En local con `npm run dev` se veía bien, por eso no se notó.
- **Arreglo:** `src/shared/maplibreWorker.ts` importa el worker con `?url` (Vite lo copia a `dist/assets`) y se lo pasa a MapLibre con `setWorkerUrl`. Lo importan las dos pantallas con mapa.
- **Cómo se comprobó:** `npm run build` + `npx vite preview` contra una API local: antes, el error del worker; después, el worker carga y los dos mapas muestran el fondo. **Para revisar un mapa, probar siempre la compilación (`npm run build && npx vite preview`), no solo `npm run dev`.**

### Corrección del 5-dic: mapa de reportes en blanco

- **Qué pasaba:** en el panel desplegado el mapa de reportes salía en blanco, sin el fondo, y los marcadores se veían deshechos.
- **Marcadores:** los conteos de cada zona (números blancos) se dibujaban también de lejos; en una ciudad se montan decenas y tapaban el color del estado. Ahora solo salen con zoom de 9 o más.
- **Fondo en blanco:** no se pudo reproducir en local (allí el fondo de CARTO sí carga), así que se protegió el mapa en lugar de adivinar la causa:
  - Los límites de los departamentos (`public/geo/departamentos.geojson`) van siempre debajo de los reportes. Aunque el fondo de CARTO no cargue, se ve Colombia.
  - Si las teselas de CARTO fallan tres veces, el mapa pasa al fondo plano y conserva los departamentos.
  - Si el navegador pierde el contexto WebGL, se vuelve a pintar al recuperarlo.
- Revisado en Edge sin interfaz: vista del país, zona acercada con conteos y con las teselas de CARTO bloqueadas. Verificado después en el panel desplegado (5-dic).
- **Mapa nacional:** se revisó igual, con y sin CARTO, en datos reales y en predicción, y se ve completo en los dos casos, porque municipios y departamentos los dibuja deck.gl, no el fondo. Se le puso el mismo blindaje: fondo plano si las teselas fallan tres veces y repintado si se pierde el contexto WebGL.

## Decisiones

- **MapLibre + deck.gl en lugar de Leaflet** (4-dic, acordado con María Juliana): permite columnas 3D, mapa de calor y miles de puntos (3.333 centros) sin trabarse, como el visor de DataBridge.
- **Una sola llamada para el mapa** (`/v1/mapa/nacional`): el panel suma los departamentos y calcula terciles en el navegador, así cambiar de color o de departamento no pide nada a la API.
- **Toda la carga de datos del mapa está en `datosMapa.ts`** y los cálculos en `logica.ts`, con prueba.
- **El color nunca va solo:** cada nivel lleva su texto en la leyenda, la ficha y el ranking.
- **Por debajo del municipio no se muestra riesgo predicho,** porque no hay casos públicos por comuna. Ese nivel muestra señales agregadas de la app.
- **Fondo oscuro de CARTO en estilo vectorial (GL),** que no pide clave (las teselas raster sí); si no carga en 4 s, fondo plano.
- **Etiqueta "Moderado"** para el nivel `medio`; en la API y en los contratos el valor sigue siendo `medio`.

## Qué falta

- Con los umbrales actuales del Modelo A, el 99 % de los municipios sale en alto; por eso el recorrido usa el riesgo comparado. Por la misma razón, si más del 80 % de los municipios visibles sale en alto, la vista «Predicción» abre en «Riesgo comparado» con un aviso que lo explica y un enlace para volver al nivel; lo que elija la persona se respeta. En «comparado» la lista dice «tercio alto/medio/bajo» y, para una entidad, los tercios son de todo el país. Los motivos de «Fiabilidad baja» quedan plegados en «Por qué». El resumen le habla al administrador del país, no de «tus municipios». Cuando Carol cambie umbrales, recalcular las predicciones.
- El mapa se revisó en Edge sin interfaz contra la API local con Supabase (capturas de los 4 pasos); falta revisarlo en un celular.
- Las señales de la comunidad por comuna siguen saliendo de un archivo simulado; la API aún no agrega por comuna.
- Despliegue en Render (y que Render tenga `/v1/mapa/nacional`).
- El login y la serie se probaron contra la API local por HTTP (login, permisos, forma de los datos) y compilando; falta revisarlos a ojo en el navegador.

### Texto de los reportes en el resumen (Isabella, 5-dic)

"Reportes recientes" del resumen muestra, como cita, lo que escribió la persona en la app (`descripcion`, que `/v1/panel/reportes` ya devolvía). Así el dashboard refleja directamente lo que la comunidad reporta desde Arca, incluido el reporte escrito libremente.


## Asistente Zancu en el panel (5-dic)

Botón «Pregúntale a Zancu» abajo a la derecha, en todas las pantallas (`src/features/asistente/`, montado en `shared/Layout.tsx`). El chat se carga al abrirlo, porque trae el modelo de intención (unos 576 kB).

- **Mismo Zancu que la app:** el panel importa `frontend/app/src/chat/` (motor, base de conocimiento y modelo de intención `modelo_zancu.json`) y el dibujo `components/Mosquito.tsx` con el alias `@app` (`vite.config.ts` y `tsconfig.json`). No hay copia: si Zancu se reentrena en la app, el panel lo usa en el siguiente despliegue. `chat/` no importa `logic/` (que trae onnxruntime-web); los textos obligatorios salen de `chat/reglas.ts`, que lee el mismo `reglas_ops.json`. Render clona el repo entero, así que `../app/src` existe al compilar el panel. Ojo: con `rootDir: frontend/panel`, un cambio solo en `frontend/app/src/chat/` no dispara el despliegue del panel; hay que desplegarlo a mano o esperar el siguiente cambio del panel.
- **Orden de respuesta** (`logica.ts`, `responderPanel`): 1) si Zancu ve un signo de alarma o un pedido de diagnóstico, responde Zancu (urgencias o «no puedo saber si tienes dengue»); 2) preguntas del panel con los datos del mapa nacional: ficha de un municipio por nombre, prioridad por probabilidad del modelo (o por casos), reportes por revisar, qué tan confiable es el modelo (métricas del JSON frente al canal endémico y dónde falla), cómo leer el mapa, qué hacer ante un brote (orientación general de la EGI arbovirosis y la OPS) y exportar; 3) lo demás de dengue lo responde Zancu, rotulado «lo que Zancu le explica a la ciudadanía». No genera texto: elige entre respuestas escritas.
- **Rol:** una entidad solo recibe datos de sus municipios (`municipiosPropios`); si pregunta por otro, se le dice que no está entre los suyos.
- **Nombres de municipio:** el más largo que aparece como palabras completas, sin tildes. Los de 4 letras o menos (Toca, Une, Cota) solo cuentan con mayúscula, porque también son palabras comunes.
- **Pruebas:** `src/tests/asistente.test.ts` (urgencias primero, sin diagnóstico, ficha, ámbito de la entidad, prioridad, «¿dónde te crías?» va a Zancu, modelo, reportes y nombres cortos).
- **Falta:** voz (la app la tiene), recordar la conversación al cambiar de pantalla y entender municipios mal escritos.

### Repe, el asistente del panel (Isabella, 5-dic)

El asistente del panel ahora es **Repe**, un frasco de repelente (`src/shared/ui/Repelente.tsx`); **Zancu, el mosquito, queda solo en la app ciudadana**. Solo cambiaron el personaje y los textos visibles: la lógica (`features/asistente/logica.ts`) sigue igual y, cuando cita el conocimiento de dengue, dice "Esto es lo que Zancu, el asistente de la app, le explica a la ciudadanía".
