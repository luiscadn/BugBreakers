import type { Municipio } from '../types'

let cache: Promise<Municipio[]> | null = null

/** Catálogo estático (contrato 7). Luis lo deja en el precache; funciona sin internet. */
export function cargarMunicipios(): Promise<Municipio[]> {
  cache ??= fetch(`${import.meta.env.BASE_URL}municipios_coords.json`).then((r) => {
    if (!r.ok) throw new Error('No se pudo cargar la lista de municipios')
    return r.json() as Promise<Municipio[]>
  })
  cache.catch(() => (cache = null))
  return cache
}

export const sinTildes = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** "MEDELLÍN" → "Medellín" (los nombres del DANE vienen en mayúsculas). */
export function titulo(s: string): string {
  return s
    .toLowerCase()
    .replace(/(^|[\s(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/\b(De|Del|La|Las|El|Los|Y)\b(?!$)/g, (m) => m.toLowerCase())
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const rad = (g: number) => (g * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLon = rad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

export const celdaGeo = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`
