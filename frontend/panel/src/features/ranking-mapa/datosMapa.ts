// Carga de polígonos y valores del mapa.
// Polígonos: public/geo/*.geojson, publicados por el pipeline (docs/contratos.md, contrato 7).
// Valores, provisional: public/demo/casos_2024.json (scripts/preparar_mapa_demo.py).
// Cuando exista GET /v1/mapa/riesgo (contrato 3.1), solo cambia este archivo.
import { useQuery } from '@tanstack/react-query'
import type { FeatureCollection, Geometry } from 'geojson'

/** Forma única que usa el panel, sin importar el nivel. */
export type PropsZona = { cod: string; nombre: string; cod_depto: string }
export type Zonas = FeatureCollection<Geometry, PropsZona>
export type CasosDemo = {
  anio: number
  fuente: string
  fecha_dato: string
  municipios: Record<string, number>
  departamentos: Record<string, number>
}

// Propiedades tal como vienen en los GeoJSON del contrato 7.
type PropsGeo = { cod_dpto: string; cod_mpio?: string; nombre: string }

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
    features: geo.features.map((f) => ({
      ...f,
      properties: {
        cod: f.properties.cod_mpio ?? f.properties.cod_dpto,
        nombre: nombreTitulo(f.properties.nombre),
        cod_depto: f.properties.cod_dpto,
      },
    })),
  }
}

const fijo = { staleTime: Infinity }

export const useDepartamentos = () =>
  useQuery({ queryKey: ['geo', 'departamentos'], queryFn: () => leerZonas('/geo/departamentos.geojson'), ...fijo })

export const useMunicipios = (activo: boolean) =>
  useQuery({
    queryKey: ['geo', 'municipios'],
    queryFn: () => leerZonas('/geo/municipios.geojson'),
    enabled: activo,
    ...fijo,
  })

export const useCasos = () =>
  useQuery({ queryKey: ['demo', 'casos'], queryFn: () => leerJson<CasosDemo>('/demo/casos_2024.json'), ...fijo })
