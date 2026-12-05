// Niveles del mapa: 3 de riesgo más "sin datos". El color nunca va solo: siempre con su texto.
export type Nivel = 'bajo' | 'medio' | 'alto' | 'sin_datos'

export const ID_TRAMA_SIN_DATOS = 'trama-sin-datos'

export const NIVELES: Record<Nivel, { texto: string; color: string }> = {
  bajo: { texto: 'Bajo', color: '#A8D5BA' },
  medio: { texto: 'Moderado', color: '#F4D35E' },
  alto: { texto: 'Alto', color: '#D95335' },
  sin_datos: { texto: 'Sin datos', color: '#D5DBDE' },
}

export const ORDEN_NIVELES: Nivel[] = ['bajo', 'medio', 'alto', 'sin_datos']

/** Relleno del polígono: "sin datos" lleva además una trama de líneas, para no depender del color. */
export const rellenoDe = (nivel: Nivel): string =>
  nivel === 'sin_datos' ? `url(#${ID_TRAMA_SIN_DATOS})` : NIVELES[nivel].color

/**
 * Nivel a partir de la probabilidad del Modelo A (propuesta inicial del documento de solución:
 * bajo < 0,20 ≤ medio < 0,50 ≤ alto). Los cortes definitivos vendrán en el JSON del modelo.
 */
export function nivelPorProbabilidad(probabilidad: number | null | undefined): Nivel {
  if (probabilidad == null || !Number.isFinite(probabilidad) || probabilidad < 0 || probabilidad > 1) {
    return 'sin_datos'
  }
  if (probabilidad < 0.2) return 'bajo'
  if (probabilidad < 0.5) return 'medio'
  return 'alto'
}

/** Provisional, mientras se pintan casos y no probabilidades: terciles de las zonas con casos. */
export function cortesTerciles(valores: number[]): [number, number] {
  const orden = valores.filter((v) => v > 0).sort((a, b) => a - b)
  if (orden.length === 0) return [0, 0]
  const en = (p: number) => orden[Math.min(orden.length - 1, Math.floor(p * orden.length))]
  return [en(1 / 3), en(2 / 3)]
}

export function nivelDe(valor: number | undefined, [c1, c2]: [number, number]): Nivel {
  if (!valor) return 'sin_datos'
  if (valor < c1) return 'bajo'
  if (valor < c2) return 'medio'
  return 'alto'
}
