// Agrupa los reportes por celda de ~1 km (celda_geo = "lat,lon" redondeado a 2 decimales, contrato 3.5).
export type Estado = 'recibido' | 'verificado' | 'atendido' | 'descartado'
export type Tipo = 'casos_en_zona' | 'criadero' | 'fumigacion_pendiente'
export type ReporteGeo = { celda_geo: string | null; estado: Estado; tipo: Tipo; municipio?: string | null }

export type Celda = {
  id: string
  /** Municipio del primer reporte de la celda (para rotular la zona). */
  municipio: string | null
  lat: number
  lon: number
  /** Polígono de la celda: ±0,005° alrededor del centro redondeado. */
  poligono: [number, number][]
  total: number
  porEstado: Record<Estado, number>
  porTipo: Record<Tipo, number>
  /** El estado que más pide acción: recibido > verificado > atendido > descartado. */
  urgente: Estado
}

const ORDEN: Estado[] = ['recibido', 'verificado', 'atendido', 'descartado']
const MEDIA = 0.005

export function celdas(reportes: ReporteGeo[]): Celda[] {
  const mapa = new Map<string, Celda>()
  for (const r of reportes) {
    const [lat, lon] = (r.celda_geo ?? '').split(',').map(Number)
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || r.celda_geo == null) continue
    let c = mapa.get(r.celda_geo)
    if (!c) {
      c = {
        id: r.celda_geo, municipio: r.municipio ?? null, lat, lon, total: 0, urgente: 'descartado',
        poligono: [[lon - MEDIA, lat - MEDIA], [lon + MEDIA, lat - MEDIA], [lon + MEDIA, lat + MEDIA], [lon - MEDIA, lat + MEDIA]],
        porEstado: { recibido: 0, verificado: 0, atendido: 0, descartado: 0 },
        porTipo: { casos_en_zona: 0, criadero: 0, fumigacion_pendiente: 0 },
      }
      mapa.set(r.celda_geo, c)
    }
    c.total++
    c.porEstado[r.estado]++
    c.porTipo[r.tipo]++
  }
  for (const c of mapa.values()) c.urgente = ORDEN.find((e) => c.porEstado[e] > 0)!
  return [...mapa.values()].sort((a, b) => b.total - a.total)
}

/** [oeste, sur, este, norte] de todas las celdas, o null si no hay. */
export function cajaCeldas(cs: Celda[]): [number, number, number, number] | null {
  if (!cs.length) return null
  return [
    Math.min(...cs.map((c) => c.lon)) - MEDIA, Math.min(...cs.map((c) => c.lat)) - MEDIA,
    Math.max(...cs.map((c) => c.lon)) + MEDIA, Math.max(...cs.map((c) => c.lat)) + MEDIA,
  ]
}

/** Zonas que más piden revisión: más reportes recibidos primero, luego más reportes en total. */
export function zonasPorRevisar(cs: Celda[], n = 5): Celda[] {
  return cs.filter((c) => c.porEstado.recibido > 0)
    .sort((a, b) => b.porEstado.recibido - a.porEstado.recibido || b.total - a.total)
    .slice(0, n)
}
