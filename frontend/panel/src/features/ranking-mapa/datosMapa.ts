// Carga de polígonos y valores del mapa.
// Polígonos: public/geo/*.geojson, publicados por el pipeline (docs/contratos.md, contrato 7).
// Valores, provisional: public/demo/*.json (scripts/preparar_mapa_demo.py).
// shortcut: lee archivos estáticos; cambiar a GET /v1/mapa/riesgo (contrato 3.1) cuando exista. Solo cambia este archivo.
import { useQuery } from '@tanstack/react-query'
import type { FeatureCollection, Geometry } from 'geojson'

/** Forma única que usa el panel, sin importar el nivel. */
export type PropsZona = {
  /** Código del departamento (2), del municipio (5) o id de la comuna ("76001-05"). */
  cod: string
  nombre: string
  cod_depto: string
  cod_mpio?: string
  /** Solo en comunas: Comuna, Localidad o Corregimiento. */
  tipo?: string
}
export type Zonas = FeatureCollection<Geometry, PropsZona>

export type CasosDemo = {
  anio: number
  fuente: string
  fecha_dato: string
  semanas_4s: string
  municipios: Record<string, number>
  departamentos: Record<string, number>
  casos_4s: { municipios: Record<string, number>; departamentos: Record<string, number> }
}

export type Senal = { reportes_7d: number; tests_7d: number; tests_recomendacion_7d: number }
export type SenalesDemo = {
  simulado: boolean
  nota: string
  comunas: Record<string, Senal>
  municipios: Record<string, Senal>
}

/** Privacidad: un grupo con menos de 5 registros no se muestra. */
export const MINIMO_GRUPO = 5

// Propiedades tal como vienen en los GeoJSON del contrato 7.
type PropsGeo = { cod_dpto?: string; cod_mpio?: string; id?: string; nombre: string; tipo?: string }

const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y'])

/** Los nombres vienen en mayúsculas, como en el DANE: "VALLE DEL CAUCA" → "Valle del Cauca". */
export function nombreTitulo(nombre: string): string {
  return nombre
    .toLocaleLowerCase('es')
    .split(' ')
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toLocaleUpperCase('es') + p.slice(1)))
    .join(' ')
}

async function leerJson<T>(ruta: string): Promise<T> {
  const r = await fetch(ruta)
  if (!r.ok) throw new Error(`No se pudo cargar ${ruta} (${r.status})`)
  return r.json() as Promise<T>
}

async function leerZonas(ruta: string): Promise<Zonas> {
  const geo = await leerJson<FeatureCollection<Geometry, PropsGeo>>(ruta)
  return {
    type: 'FeatureCollection',
    features: geo.features.map((f) => {
      const p = f.properties
      return {
        ...f,
        properties: {
          cod: p.id ?? p.cod_mpio ?? p.cod_dpto ?? '',
          nombre: nombreTitulo(p.nombre),
          cod_depto: p.cod_dpto ?? p.cod_mpio?.slice(0, 2) ?? '',
          cod_mpio: p.cod_mpio,
          tipo: p.tipo,
        },
      }
    }),
  }
}

const fijo = { staleTime: Infinity }
const zonas = (nombre: string, activo = true) => ({
  queryKey: ['geo', nombre],
  queryFn: () => leerZonas(`/geo/${nombre}.geojson`),
  enabled: activo,
  ...fijo,
})

export const useDepartamentos = () => useQuery(zonas('departamentos'))
export const useMunicipios = (activo: boolean) => useQuery(zonas('municipios', activo))
export const useComunas = (activo: boolean) => useQuery(zonas('comunas', activo))

export const useCasos = () =>
  useQuery({ queryKey: ['demo', 'casos'], queryFn: () => leerJson<CasosDemo>('/demo/casos_2024.json'), ...fijo })

export const useSenales = () =>
  useQuery({
    queryKey: ['demo', 'senales'],
    queryFn: () => leerJson<SenalesDemo>('/demo/senales_simuladas.json'),
    ...fijo,
  })
