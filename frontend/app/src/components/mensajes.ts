/** Reparte los mensajes que devuelve la lógica en las zonas de la pantalla de síntomas. Función pura. */
export interface MensajesClave {
  recomienda_prueba: string
  no_diagnostico: string
  no_aines: string
}

export interface MensajesClasificados {
  /** Primer mensaje: el del nivel (urgencias, consulta hoy, consulta y vigila). */
  titular: string
  /** Explicaciones de ajustes (embarazo, edad…) u otros textos intermedios. */
  ajustes: string[]
  /** true si la lógica incluyó la recomendación de hacerse la prueba. */
  prueba: boolean
  /** No diagnóstico y no ibuprofeno/AINES, en el orden en que llegaron. */
  avisos: string[]
}

export function clasificarMensajes(msgs: string[], M: MensajesClave): MensajesClasificados {
  const [titular = '', ...resto] = msgs
  const avisos = resto.filter((m) => m === M.no_diagnostico || m === M.no_aines)
  return {
    titular,
    ajustes: resto.filter((m) => !avisos.includes(m) && m !== M.recomienda_prueba),
    prueba: resto.includes(M.recomienda_prueba),
    avisos,
  }
}

/** Texto del contador del reporte, p. ej. "12/280". */
export function contador(texto: string, max: number): { usados: number; restantes: number; excede: boolean } {
  return { usados: texto.length, restantes: max - texto.length, excede: texto.length > max }
}

/** Detecta datos personales evidentes (teléfonos, correos) para no enviarlos por accidente. */
export const pareceDatoPersonal = (t: string): boolean => /@/.test(t) || /\d[\d\s.-]{6,}\d/.test(t)
