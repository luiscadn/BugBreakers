/** Niveles del modelo (mismo contrato que `NivelRiesgo` de services.ts; se declara aquí para no cargar el offline en pruebas). */
export type NivelRiesgo = 'bajo' | 'medio' | 'alto'

/** Un municipio de la respuesta de GET /v1/mapa/riesgo?nivel=municipio. */
export interface RiesgoMunicipio {
  cod: string
  nombre: string
  /** 0 a 1. */
  probabilidad: number
  nivel: NivelRiesgo
  casos4s: number | null
  incidencia100k: number | null
}

export interface RiesgoDepartamento {
  fechaDato: string | null
  versionModelo: string | null
  /** Semana y año de la predicción (el modelo conectado llega hasta la última semana con casos públicos). */
  anio: number | null
  semana: number | null
  /** true si la API devuelve datos de demostración. */
  simulado: boolean
  porCod: Record<string, RiesgoMunicipio>
}

import { nivelComparado } from '../logic/riesgoComparado'

const NIVELES: readonly string[] = ['bajo', 'medio', 'alto']
const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const numeroONulo = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Normaliza la respuesta de la API; descarta filas sin código, sin nivel válido o sin probabilidad. */
export function normalizarRiesgoDepartamento(crudo: unknown, altitudes: Record<string, number> = {}): RiesgoDepartamento {
  if (!esObjeto(crudo) || !Array.isArray(crudo.valores)) throw new Error('Respuesta de riesgo inesperada')
  const porCod: Record<string, RiesgoMunicipio> = {}
  // El riesgo comparado es solo para el modelo base (1.x), que sin casos recientes ordena casi al azar.
  // El modelo conectado (4.x, ROC-AUC 0,91) trae niveles calibrados: se respetan tal cual.
  const version = typeof crudo.version_modelo === 'string' ? crudo.version_modelo : ''
  const esBase = version === '' || version.startsWith('1.')
  for (const v of crudo.valores) {
    if (!esObjeto(v)) continue
    const cod = typeof v.cod === 'string' ? v.cod.padStart(5, '0') : null
    const p = numeroONulo(v.probabilidad)
    const nivel = typeof v.nivel_riesgo === 'string' && NIVELES.includes(v.nivel_riesgo) ? (v.nivel_riesgo as NivelRiesgo) : null
    if (!cod || p === null || !nivel) continue
    porCod[cod] = {
      cod,
      nombre: typeof v.nombre === 'string' ? v.nombre : cod,
      probabilidad: Math.min(1, Math.max(0, p)),
      nivel: esBase ? nivelComparado(Math.min(1, Math.max(0, p)), altitudes[cod]) : nivel,
      casos4s: numeroONulo(v.casos_4s),
      incidencia100k: numeroONulo(v.incidencia_100k),
    }
  }
  return {
    fechaDato: typeof crudo.fecha_dato === 'string' ? crudo.fecha_dato : null,
    versionModelo: typeof crudo.version_modelo === 'string' ? crudo.version_modelo : null,
    anio: numeroONulo(crudo.anio),
    semana: numeroONulo(crudo.semana),
    simulado: crudo.simulado === true,
    porCod,
  }
}

/** "x de cada 10" a partir de la probabilidad (0 a 1), redondeado al entero más cercano. */
export const deCadaDiez = (p: number): number => Math.round(Math.min(1, Math.max(0, p)) * 10)
