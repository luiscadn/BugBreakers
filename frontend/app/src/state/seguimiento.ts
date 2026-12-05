import { useSyncExternalStore } from 'react'
import { registrarChequeo, seguimientoActivo, type Seguimiento } from '../services'

/**
 * Guarda el seguimiento de la fase crítica solo en este teléfono (no se envía: es un recordatorio personal).
 * "Borrar mis datos" lo elimina con el resto (clave arca:*).
 */
const CLAVE = 'arca:seguimiento'
const oyentes = new Set<() => void>()
let cache: string | null = null

function leer(): Seguimiento | null {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Seguimiento | null } catch { return null }
}
function escribir(s: Seguimiento | null): void {
  try { if (s) localStorage.setItem(CLAVE, JSON.stringify(s)); else localStorage.removeItem(CLAVE) } catch { /* modo privado */ }
  cache = null
  oyentes.forEach((f) => f())
}

export const guardarSeguimiento = (s: Seguimiento) => escribir(s)
export const cerrarSeguimiento = () => { const s = leer(); if (s) escribir({ ...s, cerrado: true }) }
export const borrarSeguimiento = () => escribir(null)
export function chequear(conSignos: boolean): void {
  const s = leer()
  if (s) escribir(registrarChequeo(s, conSignos))
}

/** Seguimiento activo (o null si no hay, se cerró o pasó el día 14). */
export function useSeguimiento(): Seguimiento | null {
  const crudo = useSyncExternalStore(
    (f) => { oyentes.add(f); window.addEventListener('storage', f); return () => { oyentes.delete(f); window.removeEventListener('storage', f) } },
    () => { if (cache === null) { try { cache = localStorage.getItem(CLAVE) ?? '' } catch { cache = '' } } return cache },
    () => '',
  )
  if (!crudo) return null
  try { const s = JSON.parse(crudo) as Seguimiento; return seguimientoActivo(s) ? s : null } catch { return null }
}
