import type { PaqueteLocal, PaqueteMunicipio } from '../services'

/**
 * Adaptador entre el paquete de Luis (PaqueteLocal, contrato 2) y el que espera la lógica de Isabella.
 * Única diferencia estructural: `version_precauciones` es `string | null` en el de Luis y
 * `string | undefined` en el de ella. El resto es compatible.
 */
export function aPaqueteLogica(p: PaqueteLocal): PaqueteMunicipio {
  const { version_precauciones, ...resto } = p
  return version_precauciones == null ? resto : { ...resto, version_precauciones }
}
