/** Estado que la entidad de salud le da a un reporte en el panel (contrato 4.1). */
export type EstadoReporte = 'recibido' | 'verificado' | 'atendido' | 'descartado'

const VALIDOS: readonly string[] = ['recibido', 'verificado', 'atendido', 'descartado']

/** Lo que ve la persona: palabra corta, explicación y clase de la píldora. El color solo refuerza. */
export const TEXTO_ESTADO: Record<EstadoReporte, { t: string; detalle: string; clase: string }> = {
  recibido: { t: 'La entidad lo recibió', detalle: 'Tu reporte llegó a la entidad de salud de tu municipio.', clase: 'pildora-agua' },
  verificado: { t: 'Lo están revisando', detalle: 'La entidad de salud confirmó tu reporte y lo tiene pendiente de atender.', clase: 'pildora-borde' },
  atendido: { t: 'Atendido', detalle: 'La entidad de salud marcó tu reporte como atendido. Gracias por avisar.', clase: 'pildora-atendido' },
  descartado: { t: 'Revisado, sin acción', detalle: 'La entidad de salud lo revisó y no encontró qué atender.', clase: 'pildora-gris' },
}

/** Normaliza la respuesta de POST /v1/reportes/estado; descarta lo que no sea un estado conocido. */
export function normalizarEstados(crudo: unknown): Record<string, EstadoReporte> {
  const estados = typeof crudo === 'object' && crudo !== null ? (crudo as { estados?: unknown }).estados : null
  if (typeof estados !== 'object' || estados === null) throw new Error('Respuesta de estados inesperada')
  const salida: Record<string, EstadoReporte> = {}
  for (const [id, e] of Object.entries(estados)) if (typeof e === 'string' && VALIDOS.includes(e)) salida[id] = e as EstadoReporte
  return salida
}

/** Lotes de 50 ids, que es lo máximo que acepta la API por petición. */
export function enLotes<T>(lista: T[], tamano = 50): T[][] {
  const lotes: T[][] = []
  for (let i = 0; i < lista.length; i += tamano) lotes.push(lista.slice(i, i + tamano))
  return lotes
}
