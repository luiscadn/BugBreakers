import { cargarMunicipiosCoords } from '../offline'
import type { Municipio } from '../types'

/** Catálogo estático (contrato 7); lo carga y cachea el módulo offline de Luis (precache PWA). */
export const cargarMunicipios = (): Promise<Municipio[]> => cargarMunicipiosCoords()

export const sinTildes = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** "MEDELLÍN" → "Medellín" (los nombres del DANE vienen en mayúsculas). */
export function titulo(s: string): string {
  return s
    .toLowerCase()
    .replace(/(^|[\s(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/\b(De|Del|La|Las|El|Los|Y)\b(?!$)/g, (m) => m.toLowerCase())
}
