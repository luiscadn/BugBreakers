/**
 * ÚNICO punto por el que las pantallas llaman a la lógica y al offline.
 * - Offline: módulo real de Luis (src/offline/index.ts: Dexie, sync, geo, paquetes).
 * - Lógica: todavía los simulados (src/logic/mock.ts); cuando llegue src/logic/index.ts
 *   de Isabella solo cambia el import de abajo.
 */
import * as offline from './offline'
import type { NuevoRegistro, Registro } from './types'

export { evaluarLugar, evaluarSintomas, seleccionarPrecauciones } from './logic/mock'
export {
  ubicacionActual, paqueteMunicipio, iniciarAutoSync, verificarManifiestoModelos,
  centrosOrdenados, haversineKm, redondearCeldaGeo, cargarMunicipiosCoords,
} from './offline'

/** Aviso interno para que la barra superior y "Mis datos" se refresquen. */
export const EVENTO_REGISTROS = 'registros-cambiaron'
const avisarCambio = () => window.dispatchEvent(new Event(EVENTO_REGISTROS))

export interface ContextoRegistro {
  cod_divipola: string
  /** null si no hubo GPS: el registro se guarda sin celda. */
  celda_geo: string | null
  consentimiento: boolean
}

/** Guarda en IndexedDB. Sin consentimiento queda solo en el teléfono (estado 'local'). */
export async function guardarRegistro(registro: NuevoRegistro, ctx: ContextoRegistro): Promise<void> {
  await offline.guardarRegistro(
    { ...registro, cod_divipola: ctx.cod_divipola, celda_geo: ctx.celda_geo },
    ctx.consentimiento,
  )
  avisarCambio()
}

export async function listarRegistros(): Promise<Registro[]> {
  return (await offline.listarRegistros()) as unknown as Registro[]
}

export const pendientes = offline.pendientes

export async function enviarAhora() {
  try { return await offline.enviarAhora() } finally { avisarCambio() }
}

export async function borrarMisDatos(): Promise<void> {
  await offline.borrarMisDatos()
  avisarCambio()
}
