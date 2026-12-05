import { construirUrlApi } from '../services'
import { normalizarRiesgoDepartamento, type RiesgoDepartamento } from './normalizarRiesgo'

export type { RiesgoDepartamento, RiesgoMunicipio } from './normalizarRiesgo'

/** Riesgo de todos los municipios de un departamento (GET /v1/mapa/riesgo?nivel=municipio&depto=NN). */
export async function riesgoDepartamento(depto: string, senal?: AbortSignal): Promise<RiesgoDepartamento> {
  const url = construirUrlApi(`/v1/mapa/riesgo?nivel=municipio&depto=${encodeURIComponent(depto.padStart(2, '0'))}`)
  const r = await fetch(url, { signal: senal, headers: { Accept: 'application/json' } })
  if (!r.ok) throw new Error(`Riesgo del departamento: HTTP ${r.status}`)
  return normalizarRiesgoDepartamento(await r.json())
}
