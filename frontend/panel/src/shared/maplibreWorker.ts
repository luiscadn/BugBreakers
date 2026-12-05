// MapLibre 6 carga su worker desde un archivo aparte (maplibre-gl-worker.mjs) que busca junto a su propio código.
// En `npm run dev` lo encuentra, pero `npm run build` no copia ese archivo a dist/: en el panel desplegado el worker
// fallaba ("Worker failed to load"), las teselas del fondo nunca se dibujaban y los mapas quedaban en blanco.
// `?url` hace que Vite copie el archivo a dist/assets y nos dé su ruta final; se la pasamos a MapLibre antes de crear
// cualquier mapa. Este módulo se importa en cada pantalla que crea un mapa.
import { setWorkerUrl } from 'maplibre-gl'
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

setWorkerUrl(urlWorker)

export const URL_WORKER_MAPLIBRE = urlWorker
