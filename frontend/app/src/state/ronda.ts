import { useSyncExternalStore } from 'react'
import { actualizarRonda, marcarAccionRonda, nuevaSemana, type Ronda } from '../services'

/** La ronda semanal se guarda solo en este teléfono. "Borrar mis datos" la elimina. */
const CLAVE = 'arca:ronda'
const oyentes = new Set<() => void>()
let cache: string | null = null

function leer(): Ronda | null {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Ronda | null } catch { return null }
}
function escribir(r: Ronda | null): void {
  try { if (r) localStorage.setItem(CLAVE, JSON.stringify(r)); else localStorage.removeItem(CLAVE) } catch { /* modo privado */ }
  cache = null
  oyentes.forEach((f) => f())
}

export const guardarRonda = (r: Ronda) => escribir(r)
/** Con cada resultado de Mi zona la ronda se crea o se actualiza sola (conserva lo marcado en la semana). */
export function actualizarDesdeResultado(precauciones: { id: string }[], cod: string): void {
  escribir(actualizarRonda(leer(), precauciones, cod))
}
export const borrarRonda = () => escribir(null)
export function marcarEnRonda(id: string, hecha: boolean): void { const r = leer(); if (r) escribir(marcarAccionRonda(r, id, hecha)) }
export function empezarNuevaSemana(): void { const r = leer(); if (r) escribir(nuevaSemana(r)) }

export function useRonda(): Ronda | null {
  const crudo = useSyncExternalStore(
    (f) => { oyentes.add(f); window.addEventListener('storage', f); return () => { oyentes.delete(f); window.removeEventListener('storage', f) } },
    () => { if (cache === null) { try { cache = localStorage.getItem(CLAVE) ?? '' } catch { cache = '' } } return cache },
    () => '',
  )
  if (!crudo) return null
  try { return JSON.parse(crudo) as Ronda } catch { return null }
}
