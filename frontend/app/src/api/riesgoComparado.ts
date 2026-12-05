import type { RiesgoMunicipio } from './normalizarRiesgo'

/** Tercio del departamento en el que queda un municipio al ordenarlos por probabilidad. */
export type GrupoComparado = 'menor' | 'medio' | 'mayor'

export interface RiesgoComparado {
  /** Tercio de cada municipio con dato. */
  grupo: Record<string, GrupoComparado>
  /** Puesto de mayor a menor probabilidad (1 = el de mayor riesgo). Los empates comparten puesto. */
  puesto: Record<string, number>
  /** Municipios con dato. */
  total: number
}

/**
 * Reparte los municipios del departamento en tres grupos según su probabilidad.
 * Sirve porque el modelo pone a casi todos en el mismo nivel: así el mapa muestra cuáles van primero.
 * Devuelve null si no hay con qué comparar (menos de 3 municipios o todos con la misma probabilidad).
 * Los empates quedan en el mismo grupo y con el mismo puesto.
 */
export function riesgoComparado(porCod: Record<string, RiesgoMunicipio>): RiesgoComparado | null {
  const orden = Object.values(porCod).sort((a, b) => b.probabilidad - a.probabilidad || a.cod.localeCompare(b.cod))
  const total = orden.length
  if (total < 3 || orden[0].probabilidad === orden[total - 1].probabilidad) return null
  const grupo: Record<string, GrupoComparado> = {}
  const puesto: Record<string, number> = {}
  let primero = 0
  orden.forEach((m, i) => {
    if (i > 0 && m.probabilidad !== orden[i - 1].probabilidad) primero = i
    puesto[m.cod] = primero + 1
    grupo[m.cod] = primero < total / 3 ? 'mayor' : primero < (2 * total) / 3 ? 'medio' : 'menor'
  })
  return { grupo, puesto, total }
}

/** Frase corta para la persona: "entre los de mayor riesgo". */
export const TEXTO_GRUPO: Record<GrupoComparado, string> = {
  mayor: 'entre los de mayor riesgo',
  medio: 'en el grupo del medio',
  menor: 'entre los de menor riesgo',
}
