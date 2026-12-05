import type { ReactNode } from 'react'
import './Etiqueta.css'

export type NivelRiesgo = 'bajo' | 'medio' | 'alto' | 'sin_datos'
const TEXTO_NIVEL: Record<NivelRiesgo, string> = { bajo: 'Bajo', medio: 'Moderado', alto: 'Alto', sin_datos: 'Sin predicción' }

/** Nivel de riesgo en palabras, con punto y fondo del color del nivel. El texto siempre está: no depende del color. */
export function EtiquetaNivel({ nivel }: { nivel: NivelRiesgo }) {
  return <span className={`etiqueta etiqueta-nivel nivel-${nivel}`}>{TEXTO_NIVEL[nivel]}</span>
}

/** Etiqueta con borde, para estados (de un reporte, por ejemplo). */
export default function Etiqueta({ tono = 'neutro', children }: { tono?: 'neutro' | 'alerta' | 'aviso' | 'ok' | 'info'; children: ReactNode }) {
  return <span className={`etiqueta etiqueta-borde etiqueta-${tono}`}>{children}</span>
}
