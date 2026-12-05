// Cálculos del mapa nacional sin React ni mapa: color de cada municipio, terciles, ranking e indicadores.
// Se prueban en src/tests/logica.test.ts.
import type { Nivel } from './niveles'

/** Un municipio tal como viene de GET /v1/mapa/nacional (contrato 3.0). */
export type Municipio = {
  cod: string
  cod_dpto: string
  nombre: string
  departamento: string
  lat: number
  lon: number
  nivel: Nivel
  probabilidad: number | null
  casos_4s: number | null
  incidencia_4s: number | null
  casos_anio: number | null
  poblacion: number | null
  pct_urbano: number | null
  altitud_m: number | null
  irca: number | null
  anios_con_brote_5: number | null
  senales_7d: number | null
}

export type Modo = 'riesgo' | 'comparado' | 'casos_anio' | 'casos_4s' | 'incidencia_4s' | 'anios_con_brote_5'

export const MODOS: Record<Modo, { boton: string; titulo: string; unidad: string }> = {
  riesgo: { boton: 'Riesgo de brote', titulo: 'Nivel de riesgo de brote en 2 a 4 semanas (Modelo A)', unidad: '' },
  comparado: {
    boton: 'Riesgo comparado',
    titulo: 'Probabilidad de brote repartida en tercios entre los municipios visibles',
    unidad: '',
  },
  casos_anio: { boton: 'Casos del año', titulo: 'Casos de dengue notificados en el año', unidad: 'casos' },
  casos_4s: { boton: 'Casos recientes', titulo: 'Casos en las últimas 4 semanas publicadas', unidad: 'casos' },
  incidencia_4s: {
    boton: 'Por 100 mil hab.',
    titulo: 'Casos por 100 mil habitantes en las últimas 4 semanas publicadas',
    unidad: 'por 100 mil',
  },
  anios_con_brote_5: {
    boton: 'Años con brote',
    titulo: 'Años con brote en los últimos 5 (historia del municipio)',
    unidad: 'de 5',
  },
}

export type RGB = [number, number, number]

/** Colores de los niveles (mismos de niveles.ts, en RGB para deck.gl). */
export const RGB_NIVEL: Record<Nivel, RGB> = {
  bajo: [168, 213, 186],
  medio: [244, 211, 94],
  alto: [217, 83, 53],
  sin_datos: [213, 219, 222],
}

// Rampa del visor de DataBridge: de azul petróleo (poco) a rojo (mucho).
export const RAMPA: RGB[] = [
  // Un solo tono, del menta al verde azulado del logo: los modos de casos no usan verde-amarillo-rojo,
  // que queda reservado para el riesgo.
  [226, 241, 236],
  [202, 231, 225],
  [143, 203, 193],
  [72, 160, 153],
  [20, 110, 110],
  [2, 72, 75],
]

export function rampa(t: number): RGB {
  const x = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0)) * (RAMPA.length - 1)
  const i = Math.min(Math.floor(x), RAMPA.length - 2)
  const f = x - i
  return RAMPA[i].map((c, k) => Math.round(c + (RAMPA[i + 1][k] - c) * f)) as RGB
}

/** Valor numérico del municipio en el modo; `undefined` = sin dato. */
export function valorDe(m: Municipio, modo: Modo): number | undefined {
  const v = modo === 'riesgo' || modo === 'comparado' ? m.probabilidad : m[modo]
  return v == null || !Number.isFinite(v) ? undefined : v
}

/** Cortes de terciles entre los valores mayores que cero. */
export function terciles(valores: number[]): [number, number] {
  const orden = valores.filter((v) => v > 0).sort((a, b) => a - b)
  if (orden.length === 0) return [0, 0]
  const en = (p: number) => orden[Math.min(orden.length - 1, Math.floor(p * orden.length))]
  return [en(1 / 3), en(2 / 3)]
}

export function nivelPorTerciles(valor: number | undefined, [c1, c2]: [number, number]): Nivel {
  if (valor === undefined) return 'sin_datos'
  if (valor < c1) return 'bajo'
  if (valor < c2) return 'medio'
  return 'alto'
}

/**
 * Escala de color por posición (percentil) entre los municipios visibles: los casos están muy concentrados
 * (Cali o Medellín tienen cientos de veces más que un municipio pequeño) y una escala lineal dejaría todo igual.
 */
export function escalaPercentil(valores: number[]): (v: number | undefined) => number | undefined {
  const orden = valores.filter((v) => v > 0).sort((a, b) => a - b)
  return (v) => {
    if (v === undefined) return undefined
    if (v <= 0 || orden.length === 0) return 0
    let lo = 0
    let hi = orden.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (orden[mid] < v) lo = mid + 1
      else hi = mid
    }
    return orden.length === 1 ? 1 : lo / (orden.length - 1)
  }
}

export type Pintor = {
  color: (m: Municipio) => RGB
  /** Nivel en palabras (riesgo y comparado) o `null` en los modos continuos. */
  nivel: (m: Municipio) => Nivel | null
  cortes: [number, number]
}

/** Cómo se pinta cada municipio en el modo, con los municipios visibles como referencia. */
export function pintor(modo: Modo, visibles: Municipio[]): Pintor {
  const valores = visibles.map((m) => valorDe(m, modo)).filter((v): v is number => v !== undefined)
  if (modo === 'riesgo') {
    return { color: (m) => RGB_NIVEL[m.nivel], nivel: (m) => m.nivel, cortes: [0, 0] }
  }
  if (modo === 'comparado') {
    const cortes = terciles(valores)
    const nivel = (m: Municipio) => nivelPorTerciles(valorDe(m, modo), cortes)
    return { color: (m) => RGB_NIVEL[nivel(m)], nivel, cortes }
  }
  if (modo === 'anios_con_brote_5') {
    return {
      color: (m) => {
        const v = valorDe(m, modo)
        return v === undefined ? RGB_NIVEL.sin_datos : rampa(v / 5)
      },
      nivel: () => null,
      cortes: [0, 5],
    }
  }
  const t = escalaPercentil(valores)
  return {
    color: (m) => {
      const x = t(valorDe(m, modo))
      return x === undefined ? RGB_NIVEL.sin_datos : rampa(x)
    },
    nivel: () => null,
    cortes: terciles(valores),
  }
}

/** Los `n` municipios con mayor valor en el modo (riesgo: por probabilidad). */
export function ranking(municipios: Municipio[], modo: Modo, n = 15): Municipio[] {
  return municipios
    .filter((m) => valorDe(m, modo) !== undefined)
    .sort((a, b) => valorDe(b, modo)! - valorDe(a, modo)! || (b.poblacion ?? 0) - (a.poblacion ?? 0))
    .slice(0, n)
}

export type Indicadores = {
  municipios: number
  enAlto: number
  poblacionEnAlto: number
  casosAnio: number
  casos4s: number
  conInundacion: number
  centros: number
  senales: number
}

export function indicadores(
  municipios: Municipio[],
  centrosPorMunicipio: Record<string, number>,
  agua: Record<string, unknown>,
): Indicadores {
  const suma = (f: (m: Municipio) => number | null | undefined) => municipios.reduce((s, m) => s + (f(m) ?? 0), 0)
  const altos = municipios.filter((m) => m.nivel === 'alto')
  return {
    municipios: municipios.length,
    enAlto: altos.length,
    poblacionEnAlto: altos.reduce((s, m) => s + (m.poblacion ?? 0), 0),
    casosAnio: suma((m) => m.casos_anio),
    casos4s: suma((m) => m.casos_4s),
    conInundacion: municipios.filter((m) => m.cod in agua).length,
    centros: suma((m) => centrosPorMunicipio[m.cod]),
    senales: suma((m) => m.senales_7d), // los grupos de 1 a 4 vienen en null y no suman
  }
}

/** Calidad del agua según la Resolución 2115 de 2007 (escala del IRCA). */
export function textoIrca(irca: number | null): string {
  if (irca == null) return 'sin dato'
  if (irca <= 5) return 'sin riesgo'
  if (irca <= 14) return 'riesgo bajo'
  if (irca <= 35) return 'riesgo medio'
  if (irca <= 80) return 'riesgo alto'
  return 'inviable sanitariamente'
}

/** Lista para descargar: CSV con `;` y coma decimal, que Excel en español abre sin asistente. */
export function csvMunicipios(municipios: Municipio[], modo: Modo): string {
  const columnas: (keyof Municipio)[] = [
    'cod', 'nombre', 'departamento', 'nivel', 'probabilidad', 'casos_4s', 'incidencia_4s', 'casos_anio',
    'poblacion', 'pct_urbano', 'altitud_m', 'irca', 'anios_con_brote_5', 'senales_7d',
  ]
  const celda = (v: unknown) => {
    if (v == null) return ''
    const t = typeof v === 'number' ? String(v).replace('.', ',') : String(v)
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const orden = [...municipios].sort((a, b) => (valorDe(b, modo) ?? -1) - (valorDe(a, modo) ?? -1))
  return '﻿' + [columnas.join(';'), ...orden.map((m) => columnas.map((c) => celda(m[c])).join(';'))].join('\r\n')
}
