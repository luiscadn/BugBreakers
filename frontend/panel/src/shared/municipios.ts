// Municipios que la sesión puede ver, para los filtros de las pantallas.
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import { useSesion } from './sesion'

export type Municipio = { cod_divipola: string; nombre: string; departamento: string }

const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y'])

/** "VALLE DEL CAUCA" → "Valle del Cauca". */
export const titulo = (nombre: string): string =>
  nombre
    .toLocaleLowerCase('es')
    .split(' ')
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toLocaleUpperCase('es') + p.slice(1)))
    .join(' ')

/** Una entidad solo ve sus municipios; admin (lista vacía en la sesión) los ve todos. */
export function useMisMunicipios() {
  const { sesion } = useSesion()
  const catalogo = useQuery({
    queryKey: ['municipios'],
    queryFn: () => api<Municipio[]>('/v1/municipios'),
    staleTime: Infinity,
  })
  const municipios = useMemo(() => {
    const propios = new Set(sesion?.municipios ?? [])
    return (catalogo.data ?? []).filter((m) => propios.size === 0 || propios.has(m.cod_divipola))
  }, [catalogo.data, sesion])
  return { municipios, restringido: (sesion?.municipios.length ?? 0) > 0, cargando: catalogo.isPending, error: catalogo.error }
}
