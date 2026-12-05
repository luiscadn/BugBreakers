// Datos del mapa nacional.
// Valores: GET /v1/mapa/nacional (contrato 3.0). Si la API no responde, el mapa cae a
// public/demo/casos_2024.json (scripts/preparar_mapa_demo.py) y lo dice en pantalla.
// Capas: public/geo/*.geojson, publicadas por data_pipeline/geo.py (contrato 7).
import { useQuery } from '@tanstack/react-query'
import type { Feature, FeatureCollection, Geometry, Point } from 'geojson'
import { api } from '../../shared/api'
import type { Municipio } from './logica'

export type RespuestaNacional = {
  observado: {
    fuente: string
    /** Hasta qué semana llegan los casos observados (el SIVIGILA se publica con retraso). */
    casos_hasta: { anio: number; semana: number; semanas: number } | null
    anio_casos: number | null
  }
  modelo: {
    nombre: string
    anio: number | null
    semana: number | null
    fecha_dato: string | null
    version_modelo: string | null
    simulado: boolean
    umbrales: { medio?: number; alto?: number }
    metricas_test: Record<string, number>
    /** true: última emisión del Modelo A conectado (semana con casos publicados); solo cubre los municipios del modelo. */
    conectado?: boolean
    municipios_con_prediccion?: number
  }
  /** Las señales de la app de los últimos 7 días incluyen registros de demostración. */
  senales_simuladas?: boolean
  municipios: Municipio[]
}

export type PropsMunicipio = { cod_mpio: string; cod_dpto: string; nombre: string }
export type PropsDepartamento = { cod_dpto: string; nombre: string }
export type PropsComuna = {
  id: string
  cod_mpio: string
  nombre: string
  tipo: string
  personas: number | null
  viviendas: number | null
  densidad_km2: number | null
}
export type PropsCentro = { nombre: string | null; tipo: string; urgencias: boolean; cod_mpio: string }
export type PropsAgua = { cod_mpio: string; eventos: number; personas: number; ultima: string }

export type Capa<P, G extends Geometry = Geometry> = FeatureCollection<G, P>
export type CapaAgua = Capa<PropsAgua, Point> & { desde: string; hasta: string }

export type CasosDemo = {
  anio: number
  fecha_dato: string
  semanas_4s: string
  municipios: Record<string, number>
  casos_4s: { municipios: Record<string, number> }
}

export type Senal = { reportes_7d: number; tests_7d: number; tests_recomendacion_7d: number }
export type SenalesDemo = { simulado: boolean; comunas: Record<string, Senal> }

export type ClimaReciente = {
  hasta: string
  lluvia_2s: number
  temp_2s: number
  humedad_2s: number
  percentiles: { lluvia_2s: number; temp_2s: number; humedad_2s: number }
}

/** Privacidad: un grupo con menos de 5 registros no se muestra. */
export const MINIMO_GRUPO = 5

export { titulo as nombreTitulo } from '../../shared/municipios'

async function leerJson<T>(ruta: string): Promise<T> {
  const r = await fetch(ruta)
  if (!r.ok) throw new Error(`No se pudo cargar ${ruta} (${r.status})`)
  return r.json() as Promise<T>
}

const fijo = { staleTime: Infinity, retry: 1 }
const geo = <T>(nombre: string, activo = true) => ({
  queryKey: ['geo', nombre],
  queryFn: () => leerJson<T>(`/geo/${nombre}.geojson`),
  enabled: activo,
  ...fijo,
})

export const useDepartamentos = () => useQuery(geo<Capa<PropsDepartamento>>('departamentos'))
export const useMunicipiosGeo = () => useQuery(geo<Capa<PropsMunicipio>>('municipios'))
export const useComunas = () => useQuery(geo<Capa<PropsComuna>>('comunas'))
export const useCentros = () => useQuery(geo<Capa<PropsCentro, Point>>('centros_salud'))
export const useAgua = () => useQuery(geo<CapaAgua>('agua'))

export const useNacional = () =>
  useQuery({
    queryKey: ['mapa', 'nacional'],
    queryFn: async () => {
      const r = await api<RespuestaNacional>('/v1/mapa/nacional')
      // La API deja esta respuesta 10 minutos en la caché del navegador. Si en ese rato cambió de forma
      // (un despliegue), llega una copia vieja sin el bloque `modelo`: se pide de nuevo saltando la caché.
      const vieja = !r.modelo || !r.observado || (r.municipios.length > 0 && !r.municipios[0].modelo)
      return vieja ? api<RespuestaNacional>('/v1/mapa/nacional', { cache: 'reload' }) : r
    },
    retry: 0, // si la API no está, se pasa de una vez al archivo de respaldo
    staleTime: 5 * 60 * 1000,
  })

export const useCasosDemo = (activo: boolean) =>
  useQuery({ queryKey: ['demo', 'casos'], queryFn: () => leerJson<CasosDemo>('/demo/casos_2024.json'), enabled: activo, ...fijo })

export const useSenales = () =>
  useQuery({ queryKey: ['demo', 'senales'], queryFn: () => leerJson<SenalesDemo>('/demo/senales_simuladas.json'), ...fijo })

/** Clima de las últimas 2 semanas (NASA POWER, en vivo); tarda unos segundos y puede fallar. */
export const useClima = (cod: string | null) =>
  useQuery({
    queryKey: ['clima', cod],
    queryFn: () => api<ClimaReciente>(`/v1/clima/${cod}/reciente`),
    enabled: cod !== null,
    retry: 0,
    staleTime: 30 * 60 * 1000,
  })

/** Caja [oeste, sur, este, norte] de una geometría. */
export function caja(g: Geometry): [number, number, number, number] {
  const c = [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number]
  const recorrer = (x: unknown): void => {
    if (Array.isArray(x) && typeof x[0] === 'number') {
      const [lon, lat] = x as number[]
      c[0] = Math.min(c[0], lon)
      c[1] = Math.min(c[1], lat)
      c[2] = Math.max(c[2], lon)
      c[3] = Math.max(c[3], lat)
    } else if (Array.isArray(x)) x.forEach(recorrer)
  }
  const todas = (x: Geometry): unknown => ('coordinates' in x ? x.coordinates : x.geometries.map(todas))
  recorrer(todas(g))
  return c
}

export const centroCaja = (g: Geometry): [number, number] => {
  const [o, s, e, n] = caja(g)
  return [(o + e) / 2, (s + n) / 2]
}

/** Respaldo sin API: casos de 2024 guardados en el panel, sobre los polígonos del DANE. */
export function municipiosDeRespaldo(geoMun: Capa<PropsMunicipio>, casos: CasosDemo): Municipio[] {
  return geoMun.features.map((f: Feature<Geometry, PropsMunicipio>) => {
    const p = f.properties
    const [lon, lat] = centroCaja(f.geometry)
    return {
      cod: p.cod_mpio, cod_dpto: p.cod_dpto, nombre: p.nombre, departamento: '', lat, lon,
      contexto: { poblacion: null, pct_urbano: null, altitud_m: null, irca: null },
      observado: {
        casos_4s: casos.casos_4s.municipios[p.cod_mpio] ?? 0, incidencia_4s: null, semanas_sobre_canal_4s: null,
        casos_anio: casos.municipios[p.cod_mpio] ?? 0, anios_con_brote_5: null,
      },
      modelo: { nivel: 'sin_datos', probabilidad: null },
      comunidad: { senales_7d: null },
    }
  })
}
