// ¿En qué comuna cae un reporte? La API solo guarda la celda de ~1 km (celda_geo = "lat,lon"), así que se
// decide en el navegador: el centro de la celda dentro del polígono de la comuna (comunas.geojson, contrato 7).
// shortcut: se calcula solo sobre los reportes ya cargados (hasta 200); moverlo a la API si se necesita exacto.
import type { Geometry, Position } from 'geojson'

/** Centro de una celda como [lon, lat], o null si el texto no es una celda válida. */
export function centroCelda(celda: string | null): [number, number] | null {
  if (!celda) return null
  const [lat, lon] = celda.split(',').map(Number)
  return Number.isFinite(lat) && Number.isFinite(lon) ? [lon, lat] : null
}

// Trazado de rayos: cuenta los cruces de un rayo horizontal con el borde del anillo.
function enAnillo([x, y]: [number, number], anillo: Position[]): boolean {
  let dentro = false
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i]
    const [xj, yj] = anillo[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

// Dentro del anillo exterior y fuera de todos los huecos.
const enPoligono = (p: [number, number], anillos: Position[][]): boolean =>
  anillos.length > 0 && enAnillo(p, anillos[0]) && !anillos.slice(1).some((hueco) => enAnillo(p, hueco))

/** ¿El punto [lon, lat] está dentro de la geometría (Polygon o MultiPolygon)? */
export function puntoEnGeometria(p: [number, number], g: Geometry): boolean {
  if (g.type === 'Polygon') return enPoligono(p, g.coordinates)
  if (g.type === 'MultiPolygon') return g.coordinates.some((poligono) => enPoligono(p, poligono))
  return false
}

/** ¿El centro de la celda cae en la comuna? Una celda sin coordenadas no cae en ninguna. */
export function celdaEnComuna(celda: string | null, comuna: Geometry): boolean {
  const centro = centroCelda(celda)
  return centro !== null && puntoEnGeometria(centro, comuna)
}
