import type { ReactNode } from 'react'
import Icono, { type NombreIcono } from './Icono'
import Simulado from './Simulado'
import './Indicador.css'

/** Cifra destacada con su ícono, etiqueta y una nota debajo. El tono colorea solo el ícono. */
export default function Indicador({ icono, etiqueta, valor, nota, tono = 'neutro', simulado = false }: {
  icono: NombreIcono
  etiqueta: string
  valor: ReactNode
  nota?: ReactNode
  tono?: 'neutro' | 'alerta' | 'ok' | 'info'
  /** La cifra incluye datos de demostración: se rotula. */
  simulado?: boolean
}) {
  return (
    <div className="indicador">
      <span className={`indicador-icono tono-${tono}`}><Icono nombre={icono} /></span>
      <div>
        <p className="indicador-etiqueta">{etiqueta} {simulado && <Simulado />}</p>
        <p className="indicador-valor">{valor}</p>
        {nota && <p className="indicador-nota">{nota}</p>}
      </div>
    </div>
  )
}
