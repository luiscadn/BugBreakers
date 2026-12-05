import { construirUrlApi } from '../services'
import { cargarMunicipios } from './municipios'
import { normalizarRiesgoDepartamento, type RiesgoDepartamento } from './normalizarRiesgo'

export type { RiesgoDepartamento, RiesgoMunicipio } from './normalizarRiesgo'

/** Riesgo de todos los municipios de un departamento (GET /v1/mapa/riesgo?nivel=municipio&depto=NN). */
export async function riesgoDepartamento(depto: string, senal?: AbortSignal): Promise<RiesgoDepartamento> {
  const url = construirUrlApi(`/v1/mapa/riesgo?nivel=municipio&depto=${encodeURIComponent(depto.padStart(2, '0'))}`)
  const r = await fetch(url, { signal: senal, headers: { Accept: 'application/json' } })
  if (!r.ok) throw new Error(`Riesgo del departamento: HTTP ${r.status}`)
  // Altitud de cada municipio para la regla de los 2.200 m del riesgo comparado; si el catálogo falla, decide solo el modelo.
  const catalogo = await cargarMunicipios().catch(() => [])
  const altitudes = Object.fromEntries(catalogo.filter((m) => typeof m.alt === 'number').map((m) => [m.cod, m.alt as number]))
  return normalizarRiesgoDepartamento(await r.json(), altitudes)
}
