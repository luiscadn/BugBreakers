// Carga de polígonos y valores del mapa.
// Provisional: los valores salen de public/demo/casos_2024.json (scripts/preparar_mapa_demo.py).
// Cuando exista GET /v1/mapa/riesgo (docs/contratos.md, 3.1), solo cambia este archivo.
import { useQuery } from '@tanstack/react-query'
import type { FeatureCollection, Geometry } from 'geojson'

export type PropsZona = { cod: string; nombre: string; cod_depto?: string; departamento?: string }
export type Zonas = FeatureCollection<Geometry, PropsZona>
export type CasosDemo = {
  anio: number
  fuente: string
  fecha_dato: string
  municipios: Record<string, number>
  departamentos: Record<string, number>
}

async function leerJson<T>(ruta: string): Promise<T> {
  const r = await fetch(ruta)
  if (!r.ok) throw new Error(`No se pudo cargar ${ruta} (${r.status})`)
  return r.json() as Promise<T>
}

const fijo = { staleTime: Infinity }

export const useDepartamentos = () =>
  useQuery({ queryKey: ['geo', 'departamentos'], queryFn: () => leerJson<Zonas>('/geo/departamentos.geojson'), ...fijo })

export const useMunicipios = (activo: boolean) =>
  useQuery({
    queryKey: ['geo', 'municipios'],
    queryFn: () => leerJson<Zonas>('/geo/municipios.geojson'),
    enabled: activo,
    ...fijo,
  })

export const useCasos = () =>
  useQuery({ queryKey: ['demo', 'casos'], queryFn: () => leerJson<CasosDemo>('/demo/casos_2024.json'), ...fijo })
