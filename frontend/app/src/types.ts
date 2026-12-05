/**
 * Tipos propios de las pantallas. Los tipos de la lógica (Isabella, contrato 6) y del offline (Luis)
 * NO se duplican aquí: se importan de `./services`, que es el único punto de entrada.
 */
import type { EstadoSync, RegistroLugar, RegistroReporte, RegistroSintomas } from './services'

export interface Municipio {
  cod: string
  nombre: string
  depto: string
  lat: number
  lon: number
  /** Altitud en metros; la usa el riesgo comparado (logic/riesgoComparado.ts). */
  alt?: number
}

/** Lo que guarda IndexedDB sobre un registro (lo agrega Luis al guardar). */
interface Guardado {
  id: string
  creado_en: string
  estado_sync: EstadoSync
  /** Motivo si el servidor lo rechazó (estado 'error'). */
  error_sync?: string | null
}

/** Registro tal como lo lista "Mis datos". */
export type Registro = (RegistroLugar | RegistroSintomas | RegistroReporte) & Guardado
