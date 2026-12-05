/**
 * Geolocalización offline, redondeo a celda de ~1 km y cálculo de distancias.
 *
 * Cumple con:
 * - Contrato 4: `celda_geo` en formato `"lat,lon"` con exactamente 2 decimales (`.toFixed(2)`).
 * - Contrato 6: firmas de `ubicacionActual` y `centrosOrdenados`.
 * - Contrato 7: lectura del catálogo estático `/municipios_coords.json`.
 */

const RADIO_TIERRA_KM = 6371;
const DEG_A_RAD = Math.PI / 180;
const URL_MUNICIPIOS_COORDS = '/municipios_coords.json';

const OPCIONES_GPS_DEFECTO: PositionOptions = {
  // En modo avión sin red Wi-Fi/celular, `enableHighAccuracy` solicita el chip GNSS/GPS.
  enableHighAccuracy: true,
  timeout: 10_000,
  maximumAge: 300_000,
};

/** Par de coordenadas geográficas en grados decimales (WGS84). */
export interface Coordenadas {
  lat: number;
  lon: number;
}

/** Entrada del catálogo estático `municipios_coords.json` (Contrato 7). */
export interface MunicipioCoord {
  cod: string;
  nombre: string;
  depto: string;
  lat: number;
  lon: number;
  /** Altitud en metros (Open-Meteo Elevation, la misma del paquete). */
  alt?: number;
}

/** Resultado de la detección de ubicación del usuario (Contrato 6). */
export interface UbicacionResultado {
  lat: number | null;
  lon: number | null;
  cod_divipola: string | null;
  nombre_municipio: string | null;
  celda_geo: string | null;
  fuente: 'gps' | 'manual' | 'sin_ubicacion';
}

/** Forma mínima de un centro de salud proveniente de `PaqueteMunicipio['centros']` (Contrato 2). */
export interface CentroBase {
  id: string;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  lat: number | null;
  lon: number | null;
  tipo: string;
  tiene_urgencias: boolean | null;
}

/** Centro de salud enriquecido con distancia al usuario en kilómetros (Contrato 6). */
export type CentroConDistancia<T extends CentroBase = CentroBase> = T & {
  distancia_km: number | null;
};

let municipiosCache: MunicipioCoord[] | null = null;
let municipiosEnVuelo: Promise<MunicipioCoord[]> | null = null;

function crearSinUbicacion(): UbicacionResultado {
  return {
    lat: null,
    lon: null,
    cod_divipola: null,
    nombre_municipio: null,
    celda_geo: null,
    fuente: 'sin_ubicacion',
  };
}

function esCoordenadaValida(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon)
  );
}

function formatearDosDecimales(valor: number): string {
  const fijo = valor.toFixed(2);
  // Evita "-0.00" cuando un valor cercano a cero redondea a cero negativo.
  return fijo === '-0.00' ? '0.00' : fijo;
}

/**
 * Calcula la distancia ortodrómica (fórmula de Haversine) en kilómetros entre dos puntos.
 */
export function haversineKm(a: Coordenadas, b: Coordenadas): number {
  const dLat = (b.lat - a.lat) * DEG_A_RAD;
  const dLon = (b.lon - a.lon) * DEG_A_RAD;
  const lat1 = a.lat * DEG_A_RAD;
  const lat2 = b.lat * DEG_A_RAD;

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  const hAcotado = Math.min(1, Math.max(0, h));

  return 2 * RADIO_TIERRA_KM * Math.atan2(Math.sqrt(hAcotado), Math.sqrt(1 - hAcotado));
}

/**
 * Redondea latitud y longitud a una celda de ~1 km con exactamente 2 decimales (`"lat,lon"`).
 * Cumple el patrón `^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$` exigido por el Contrato 4.
 */
export function redondearCeldaGeo(lat: number, lon: number): string {
  if (!esCoordenadaValida(lat, lon)) {
    throw new RangeError('Coordenadas inválidas para redondear celda_geo');
  }
  return `${formatearDosDecimales(lat)},${formatearDosDecimales(lon)}`;
}

/**
 * Encuentra el municipio más cercano a `(lat, lon)` usando distancia Haversine.
 * Retorna `null` si el catálogo está vacío o las coordenadas no son finitas.
 */
export function buscarMunicipioMasCercano(
  lat: number,
  lon: number,
  municipios: readonly MunicipioCoord[],
): MunicipioCoord | null {
  if (!esCoordenadaValida(lat, lon) || municipios.length === 0) {
    return null;
  }

  const origen: Coordenadas = { lat, lon };
  let masCercano: MunicipioCoord | null = null;
  let menorDistancia = Infinity;

  for (const municipio of municipios) {
    if (!esCoordenadaValida(municipio.lat, municipio.lon)) {
      continue;
    }
    const distancia = haversineKm(origen, municipio);
    if (distancia < menorDistancia) {
      menorDistancia = distancia;
      masCercano = municipio;
    }
  }

  return masCercano;
}

/**
 * Lee y cachea en memoria `/municipios_coords.json` vía `fetch`
 * (precacheado por el service worker para operar sin conexión).
 */
export async function cargarMunicipiosCoords(): Promise<MunicipioCoord[]> {
  if (municipiosCache !== null) {
    return municipiosCache;
  }
  if (municipiosEnVuelo !== null) {
    return municipiosEnVuelo;
  }

  municipiosEnVuelo = (async () => {
    const respuesta = await fetch(URL_MUNICIPIOS_COORDS);
    if (!respuesta.ok) {
      throw new Error(`No se pudo cargar ${URL_MUNICIPIOS_COORDS} (HTTP ${respuesta.status})`);
    }
    const datos: unknown = await respuesta.json();
    if (!Array.isArray(datos)) {
      throw new Error(`Formato inválido en ${URL_MUNICIPIOS_COORDS}: se esperaba un arreglo`);
    }
    municipiosCache = datos as MunicipioCoord[];
    return municipiosCache;
  })();

  try {
    return await municipiosEnVuelo;
  } finally {
    municipiosEnVuelo = null;
  }
}

/**
 * Obtiene la ubicación GPS offline del navegador, ubica el municipio más cercano en
 * `municipios_coords.json` y redondea `celda_geo` a 2 decimales (~1 km).
 * Nunca lanza excepciones: ante permisos denegados, falta de soporte o timeout,
 * retorna `fuente: 'sin_ubicacion'` con todos los campos geográficos en `null`.
 */
export async function ubicacionActual(
  opciones: PositionOptions = OPCIONES_GPS_DEFECTO,
): Promise<UbicacionResultado> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.geolocation ||
    typeof navigator.geolocation.getCurrentPosition !== 'function'
  ) {
    return crearSinUbicacion();
  }

  const posicion = await new Promise<GeolocationPosition | null>((resolver) => {
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolver(pos),
        () => resolver(null),
        opciones,
      );
    } catch {
      resolver(null);
    }
  });

  if (posicion === null) {
    return crearSinUbicacion();
  }

  const { latitude: lat, longitude: lon } = posicion.coords;
  if (!esCoordenadaValida(lat, lon)) {
    return crearSinUbicacion();
  }

  let municipio: MunicipioCoord | null = null;
  try {
    const municipios = await cargarMunicipiosCoords();
    municipio = buscarMunicipioMasCercano(lat, lon, municipios);
  } catch {
    municipio = null;
  }

  return {
    lat,
    lon,
    cod_divipola: municipio ? municipio.cod : null,
    nombre_municipio: municipio ? municipio.nombre : null,
    celda_geo: redondearCeldaGeo(lat, lon),
    fuente: 'gps',
  };
}

/**
 * Calcula `distancia_km` con Haversine para cada centro y ordena del más cercano al más lejano.
 * Si no hay coordenadas del usuario, devuelve `distancia_km: null` manteniendo el orden original.
 * Los centros sin coordenadas propias quedan al final con `distancia_km: null`.
 */
export function centrosOrdenados<T extends CentroBase>(
  centros: readonly T[],
  coords?: Coordenadas | null,
): CentroConDistancia<T>[] {
  if (!coords || !esCoordenadaValida(coords.lat, coords.lon)) {
    return centros.map((centro) => ({
      ...centro,
      distancia_km: null,
    }));
  }

  const origen: Coordenadas = { lat: coords.lat, lon: coords.lon };

  return centros
    .map((centro): CentroConDistancia<T> => {
      if (!esCoordenadaValida(centro.lat, centro.lon)) {
        return { ...centro, distancia_km: null };
      }
      const distancia_km = haversineKm(origen, {
        lat: centro.lat as number,
        lon: centro.lon as number,
      });
      return { ...centro, distancia_km };
    })
    .sort((a, b) => {
      if (a.distancia_km === null && b.distancia_km === null) return 0;
      if (a.distancia_km === null) return 1;
      if (b.distancia_km === null) return -1;
      return a.distancia_km - b.distancia_km;
    });
}
