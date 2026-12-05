import { construirUrlApi } from '../services'
import { enLotes, normalizarEstados, type EstadoReporte } from './normalizarEstados'

export { TEXTO_ESTADO, type EstadoReporte } from './normalizarEstados'

const CLAVE = 'arca:estados-reportes'

/** Últimos estados conocidos, para verlos también sin internet. */
export function estadosGuardados(): Record<string, EstadoReporte> {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Record<string, EstadoReporte> } catch { return {} }
}

export function borrarEstadosReportes(): void {
  try { localStorage.removeItem(CLAVE) } catch { /* modo privado */ }
}

/**
 * Pregunta a la API en qué va cada reporte enviado desde este teléfono (POST /v1/reportes/estado).
 * Solo viajan los ids, que son al azar y no identifican a nadie. Guarda la respuesta para usarla sin internet.
 */
export async function consultarEstadosReportes(ids: string[], senal?: AbortSignal): Promise<Record<string, EstadoReporte>> {
  const estados = estadosGuardados()
  for (const lote of enLotes(ids)) {
    const r = await fetch(construirUrlApi('/v1/reportes/estado'), {
      method: 'POST', signal: senal, headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ids: lote }),
    })
    if (!r.ok) throw new Error(`Estado de reportes: HTTP ${r.status}`)
    Object.assign(estados, normalizarEstados(await r.json()))
  }
  try { localStorage.setItem(CLAVE, JSON.stringify(estados)) } catch { /* modo privado */ }
  return estados
}
