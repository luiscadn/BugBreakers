// Cálculos del mapa nacional sin React ni mapa: vistas, color de cada municipio, terciles, ranking e indicadores.
// Se prueban en src/tests/logica.test.ts.
import type { Nivel } from './niveles'

/**
 * Un municipio tal como viene de GET /v1/mapa/nacional (contrato 3.0). Lo observado, lo estimado por el modelo,
 * el contexto del territorio y las señales de la app van en bloques separados y nunca se mezclan en una capa.
 */
export type Municipio = {
  cod: string
  cod_dpto: string
  nombre: string
  departamento: string
  lat: number
  lon: number
  contexto: { poblacion: number | null; pct_urbano: number | null; altitud_m: number | null; irca: number | null }
  observado: {
    casos_4s: number | null
    incidencia_4s: number | null
    semanas_sobre_canal_4s: number | null
    casos_anio: number | null
    anios_con_brote_5: number | null
  }
  modelo: { nivel: Nivel; probabilidad: number | null }
  comunidad: { senales_7d: number | null }
}

/** Dos versiones del mapa: lo que pasó (casos notificados) y lo que estima el modelo. */
export type Vista = 'real' | 'modelo'

export type Modo =
  | 'casos_anio'
  | 'casos_4s'
  | 'incidencia_4s'
  | 'semanas_sobre_canal_4s'
  | 'anios_con_brote_5'
  | 'riesgo'
  | 'comparado'

export const VISTAS: Record<Vista, { boton: string; sello: string; modos: Modo[] }> = {
  real: {
    boton: 'Datos reales',
    sello: 'DATOS REALES · casos notificados al SIVIGILA',
    modos: ['casos_anio', 'casos_4s', 'incidencia_4s', 'semanas_sobre_canal_4s', 'anios_con_brote_5'],
  },
  modelo: {
    boton: 'Predicción del modelo',
    sello: 'PREDICCIÓN · estimación del Modelo A, no son casos',
    modos: ['riesgo', 'comparado'],
  },
}

export const MODOS: Record<Modo, { boton: string; titulo: string; unidad: string; vista: Vista }> = {
  casos_anio: { boton: 'Casos del año', titulo: 'Casos de dengue notificados en el año', unidad: 'casos', vista: 'real' },
  casos_4s: { boton: 'Casos recientes', titulo: 'Casos en las últimas 4 semanas publicadas', unidad: 'casos', vista: 'real' },
  incidencia_4s: {
    boton: 'Por 100 mil hab.',
    titulo: 'Casos por 100 mil habitantes en las últimas 4 semanas publicadas',
    unidad: 'por 100 mil',
    vista: 'real',
  },
  semanas_sobre_canal_4s: {
    boton: 'Sobre el canal endémico',
    titulo: 'Semanas sobre el canal endémico (de las últimas 4): el método actual, que avisa cuando el brote ya empezó',
    unidad: 'de 4 semanas',
    vista: 'real',
  },
  anios_con_brote_5: {
    boton: 'Años con brote',
    titulo: 'Años con brote en los últimos 5 (historia del municipio)',
    unidad: 'de 5',
    vista: 'real',
  },
  riesgo: { boton: 'Nivel del modelo', titulo: 'Riesgo de brote en 2 a 4 semanas según el Modelo A', unidad: '', vista: 'modelo' },
  comparado: {
    boton: 'Riesgo comparado',
    titulo: 'Probabilidad del modelo repartida en tercios entre los municipios visibles',
    unidad: '',
    vista: 'modelo',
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

/** Valor numérico del municipio en el modo; `undefined` = sin dato. Cada modo lee solo su bloque. */
export function valorDe(m: Municipio, modo: Modo): number | undefined {
  const v = modo === 'riesgo' || modo === 'comparado' ? m.modelo.probabilidad : m.observado[modo]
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
  /** Nivel en palabras (vista del modelo) o `null` en los modos continuos de datos reales. */
  nivel: (m: Municipio) => Nivel | null
}

/** Cómo se pinta cada municipio en el modo, con los municipios visibles como referencia. */
export function pintor(modo: Modo, visibles: Municipio[]): Pintor {
  const valores = visibles.map((m) => valorDe(m, modo)).filter((v): v is number => v !== undefined)
  if (modo === 'riesgo') return { color: (m) => RGB_NIVEL[m.modelo.nivel], nivel: (m) => m.modelo.nivel }
  if (modo === 'comparado') {
    const cortes = terciles(valores)
    const nivel = (m: Municipio) => nivelPorTerciles(valorDe(m, modo), cortes)
    return { color: (m) => RGB_NIVEL[nivel(m)], nivel }
  }
  // Escalas fijas para conteos de semanas o años: 0 a 4 y 0 a 5.
  const tope = modo === 'semanas_sobre_canal_4s' ? 4 : modo === 'anios_con_brote_5' ? 5 : 0
  const t = tope ? (v: number | undefined) => (v === undefined ? undefined : v / tope) : escalaPercentil(valores)
  return {
    color: (m) => {
      const x = t(valorDe(m, modo))
      return x === undefined ? RGB_NIVEL.sin_datos : rampa(x)
    },
    nivel: () => null,
  }
}

/**
 * Municipios que la sesión ve a detalle. `null` = todos: administrador, o entidad sin lista en el token
 * (misma regla que `permitidos` en backend/app/features/panel/comun.py).
 */
export function municipiosPropios(sesion: { rol: string; municipios: string[] } | null): Set<string> | null {
  if (!sesion || sesion.rol === 'admin' || sesion.municipios.length === 0) return null
  return new Set(sesion.municipios)
}

export const esPropio = (cod: string, propios: Set<string> | null): boolean => propios === null || propios.has(cod)

/** Los `n` municipios con mayor valor en el modo. Empates: el más poblado primero. */
export function ranking(municipios: Municipio[], modo: Modo, n = 15): Municipio[] {
  return municipios
    .filter((m) => valorDe(m, modo) !== undefined)
    .sort((a, b) => valorDe(b, modo)! - valorDe(a, modo)! || (b.contexto.poblacion ?? 0) - (a.contexto.poblacion ?? 0))
    .slice(0, n)
}

export type Indicadores = {
  municipios: number
  real: { casosAnio: number; casos4s: number; sobreCanal: number; conInundacion: number; centros: number }
  modelo: { enAlto: number; enMedio: number; poblacionEnAlto: number; pctAlto: number; conPrediccion: number }
  senales: number
}

export function indicadores(
  municipios: Municipio[],
  centrosPorMunicipio: Record<string, number>,
  agua: Record<string, unknown>,
): Indicadores {
  const suma = (f: (m: Municipio) => number | null | undefined) => municipios.reduce((s, m) => s + (f(m) ?? 0), 0)
  const altos = municipios.filter((m) => m.modelo.nivel === 'alto')
  const conPrediccion = municipios.filter((m) => m.modelo.nivel !== 'sin_datos').length
  return {
    municipios: municipios.length,
    real: {
      casosAnio: suma((m) => m.observado.casos_anio),
      casos4s: suma((m) => m.observado.casos_4s),
      sobreCanal: municipios.filter((m) => (m.observado.semanas_sobre_canal_4s ?? 0) > 0).length,
      conInundacion: municipios.filter((m) => m.cod in agua).length,
      centros: suma((m) => centrosPorMunicipio[m.cod]),
    },
    modelo: {
      enAlto: altos.length,
      enMedio: municipios.filter((m) => m.modelo.nivel === 'medio').length,
      poblacionEnAlto: altos.reduce((s, m) => s + (m.contexto.poblacion ?? 0), 0),
      // Hacia abajo: 1.119 de 1.122 es 99 %, no "100 %".
      // Sobre los municipios con predicción: el conectado cubre 150, y 98 de 1.122 diría 8 % cuando es 65 %.
      pctAlto: conPrediccion ? Math.floor((100 * altos.length) / conPrediccion) : 0,
      conPrediccion,
    },
    senales: suma((m) => m.comunidad.senales_7d), // los grupos de 1 a 4 vienen en null y no suman
  }
}

/**
 * Línea base: el canal endémico en la misma prueba 2023-2024 (ml/README.md, "Resultados en prueba").
 * Es lo que hacen hoy las secretarías; el modelo solo sirve si le gana.
 */
export const CANAL_ENDEMICO = { sensibilidad: 0.73, precision: 0.93, F1: 0.82 }

export type Fiabilidad = { fiable: boolean; motivos: string[] }

/** Si las métricas de prueba del modelo alcanzan las metas de docs/metas_modelo_a.md. */
export function fiabilidad(m: Record<string, number> | undefined, prevalencia = 0.646): Fiabilidad {
  if (!m || !Object.keys(m).length) return { fiable: false, motivos: ['Sin métricas del modelo.'] }
  const f = (x: number) => x.toFixed(2).replace('.', ',')
  const motivos: string[] = []
  const brierBase = prevalencia * (1 - prevalencia)
  if ((m['ROC-AUC'] ?? 0) < 0.75) motivos.push(`ROC-AUC ${f(m['ROC-AUC'] ?? 0)}: distingue poco (0,5 es azar; meta 0,75).`)
  if ((m['PR-AUC'] ?? 0) < prevalencia + 0.1)
    motivos.push(`PR-AUC ${f(m['PR-AUC'] ?? 0)}: casi igual a la proporción de brotes (${f(prevalencia)}).`)
  if ((m.F1 ?? 0) <= CANAL_ENDEMICO.F1) motivos.push(`F1 ${f(m.F1 ?? 0)}: no supera al canal endémico (${f(CANAL_ENDEMICO.F1)}).`)
  if ((m['precisión'] ?? 0) < 0.8) motivos.push(`Precisión ${f(m['precisión'] ?? 0)}: muchas falsas alarmas (meta 0,80).`)
  if ((m.Brier ?? 1) >= brierBase)
    motivos.push(`Brier ${f(m.Brier ?? 1)}: peor que decir siempre la proporción de brotes (${f(brierBase)}).`)
  return { fiable: motivos.length === 0, motivos }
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

/**
 * Lista para descargar: CSV con `;` y coma decimal, que Excel en español abre sin asistente.
 * Las columnas llevan el prefijo de su bloque (`real_`, `modelo_`) para que nadie confunda una estimación con un dato.
 */
/** Encabezado y filas de la lista del mapa, ordenadas por el color elegido. Las usan el CSV y el Excel. */
export function filasMunicipios(municipios: Municipio[], modo: Modo): (string | number | null)[][] {
  const columnas = columnasMunicipio()
  const orden = [...municipios].sort((a, b) => (valorDe(b, modo) ?? -1) - (valorDe(a, modo) ?? -1))
  return [columnas.map(([c]) => c), ...orden.map((m) => columnas.map(([, f]) => f(m) ?? null))]
}

function columnasMunicipio(): [string, (m: Municipio) => string | number | null][] {
  return [
    ['cod', (m) => m.cod],
    ['nombre', (m) => m.nombre],
    ['departamento', (m) => m.departamento],
    ['real_casos_anio', (m) => m.observado.casos_anio],
    ['real_casos_4s', (m) => m.observado.casos_4s],
    ['real_incidencia_4s', (m) => m.observado.incidencia_4s],
    ['real_semanas_sobre_canal_4s', (m) => m.observado.semanas_sobre_canal_4s],
    ['real_anios_con_brote_5', (m) => m.observado.anios_con_brote_5],
    ['modelo_nivel', (m) => m.modelo.nivel],
    ['modelo_probabilidad', (m) => m.modelo.probabilidad],
    ['poblacion', (m) => m.contexto.poblacion],
    ['pct_urbano', (m) => m.contexto.pct_urbano],
    ['altitud_m', (m) => m.contexto.altitud_m],
    ['irca', (m) => m.contexto.irca],
    ['senales_app_7d', (m) => m.comunidad.senales_7d],
  ]
}

export function csvMunicipios(municipios: Municipio[], modo: Modo): string {
  const celda = (v: unknown) => {
    if (v == null) return ''
    const t = typeof v === 'number' ? String(v).replace('.', ',') : String(v)
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  return '\ufeff' + filasMunicipios(municipios, modo).map((f) => f.map(celda).join(';')).join('\r\n')
}
