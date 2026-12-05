/**
 * ÚNICO punto por el que las pantallas llaman a la lógica y al offline.
 * - Lógica: todavía el simulado (src/logic/mock.ts). Cuando entre feature/app-reglas, solo cambia
 *   la línea `export * from './logic/mock'` por `export * from './logic'`.
 * - Offline: módulo real de Luis (src/offline/index.ts), con exports explícitos para no chocar
 *   con los nombres de tipos de la lógica (RespuestasLugar, NivelSintomas, RangoEdad, TipoReporte…).
 */
import * as offline from './offline'
import type { RegistroNuevo } from './offline'
import type { Registro } from './types'

export * from './logic/mock'

export {
  ubicacionActual, paqueteMunicipio, iniciarAutoSync, verificarManifiestoModelos,
  centrosOrdenados, haversineKm, redondearCeldaGeo, cargarMunicipiosCoords, construirUrlApi,
} from './offline'
export type {
  EstadoSync,
  PaqueteResultado,
  PrediccionVigente,
  ResultadoSync,
  UbicacionResultado,
  CentroPaquete as Centro,
  PaqueteMunicipio as PaqueteLocal,
} from './offline'

/** Aviso interno para que la barra superior y "Mis datos" se refresquen. */
export const EVENTO_REGISTROS = 'registros-cambiaron'
const avisarCambio = () => window.dispatchEvent(new Event(EVENTO_REGISTROS))

/**
 * Guarda en IndexedDB lo que sale de registroDeLugar / registroDeSintomas / registroDeReporte
 * (ya traen cod_divipola y celda_geo). Sin consentimiento queda solo en el teléfono (estado 'local').
 */
export async function guardarRegistro(
  registro: Pick<RegistroNuevo, 'tipo' | 'cod_divipola' | 'celda_geo'>,
  consentimiento: boolean,
): Promise<void> {
  await offline.guardarRegistro({ ...registro } as RegistroNuevo, consentimiento)
  avisarCambio()
}

export async function listarRegistros(): Promise<Registro[]> {
  return (await offline.listarRegistros()) as unknown as Registro[]
}

export const pendientes = offline.pendientes

/** Aviso interno: empezó un envío manual (la píldora de la barra superior dice "Enviando…"). */
export const EVENTO_ENVIO_INICIADO = 'envio-iniciado'

/** Detalle de `registros-cambiaron` al terminar un envío: `errorRed` viene del error_red del resultado. */
export interface DetalleFinEnvio { errorRed: boolean }

export async function enviarAhora() {
  window.dispatchEvent(new Event(EVENTO_ENVIO_INICIADO))
  let errorRed = true
  try {
    const r = await offline.enviarAhora()
    errorRed = Boolean(r.error_red)
    return r
  } finally {
    window.dispatchEvent(new CustomEvent<DetalleFinEnvio>(EVENTO_REGISTROS, { detail: { errorRed } }))
  }
}

export async function borrarMisDatos(): Promise<void> {
  await offline.borrarMisDatos()
  avisarCambio()
}
