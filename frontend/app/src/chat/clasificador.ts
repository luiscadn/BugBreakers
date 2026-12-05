/**
 * Clasificador de intención de Zancu: regresión logística sobre n-gramas de letras, entrenada en
 * ml/zancu/entrenar_zancu.py. Corre en el teléfono, sin internet y sin librerías: son sumas y una exponencial.
 * Solo dice de qué tema es la pregunta. Las respuestas siguen siendo las escritas en conocimiento.ts.
 */
import pesos from './modelo_zancu.json'

export interface Intencion {
  /** Intención más probable. */
  clase: string
  /** Su probabilidad, de 0 a 1. */
  p: number
  /** Probabilidad de que la frase describa un signo de alarma. */
  pAlarma: number
}

export const VERSION_MODELO_ZANCU: string = pesos.version
export const UMBRAL_TEMA: number = pesos.umbrales.tema
export const UMBRAL_ALARMA: number = pesos.umbrales.alarma

const [N_MIN, N_MAX] = pesos.ngramas
const INDICE = new Map<string, number>(pesos.vocabulario.map((g, i) => [g, i]))
const I_ALARMA = pesos.clases.indexOf('alarma')

/** N-gramas de 2 a 4 letras dentro de cada palabra, con un espacio a cada lado. Igual que en el script de Python. */
export function ngramas(textoNormalizado: string): string[] {
  const salida: string[] = []
  for (const palabra of textoNormalizado.split(' ')) {
    if (!palabra) continue
    const w = ` ${palabra} `
    for (let n = N_MIN; n <= N_MAX; n++) for (let i = 0; i + n <= w.length; i++) salida.push(w.slice(i, i + n))
  }
  return salida
}

/** Recibe el texto ya normalizado (minúsculas, sin tildes ni signos). Devuelve null si no reconoce ninguna letra. */
export function clasificar(textoNormalizado: string): Intencion | null {
  // TF-IDF con norma 2, como TfidfVectorizer de scikit-learn.
  const tf = new Map<number, number>()
  for (const g of ngramas(textoNormalizado)) {
    const i = INDICE.get(g)
    if (i !== undefined) tf.set(i, (tf.get(i) ?? 0) + 1)
  }
  if (tf.size === 0) return null
  let norma = 0
  for (const [i, n] of tf) {
    const v = n * pesos.idf[i]
    tf.set(i, v)
    norma += v * v
  }
  norma = Math.sqrt(norma)

  const logits = pesos.clases.map((_, c) => {
    let z = pesos.intercepto[c]
    for (const [i, v] of tf) z += (pesos.coef[c][i] * v) / norma
    return z
  })
  const max = Math.max(...logits)
  const exp = logits.map((z) => Math.exp(z - max))
  const suma = exp.reduce((a, b) => a + b, 0)
  const prob = exp.map((e) => e / suma)
  const mejor = prob.indexOf(Math.max(...prob))
  return { clase: pesos.clases[mejor], p: prob[mejor], pAlarma: prob[I_ALARMA] }
}
