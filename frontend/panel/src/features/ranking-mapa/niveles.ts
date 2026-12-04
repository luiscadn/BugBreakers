// Clasificación en 3 niveles más "sin datos". El color nunca va solo: siempre con su texto.
export type Nivel = 'bajo' | 'medio' | 'alto' | 'sin_datos'

export const NIVELES: Record<Nivel, { texto: string; color: string }> = {
  bajo: { texto: 'Bajo', color: '#fee08b' },
  medio: { texto: 'Medio', color: '#f98e52' },
  alto: { texto: 'Alto', color: '#b2182b' },
  sin_datos: { texto: 'Sin casos notificados', color: '#cbd2d9' },
}

/** Cortes por terciles de las zonas con al menos un caso. */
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
