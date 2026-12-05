import type { ReactNode } from 'react'
import Icono, { type NombreIcono } from './Icono'
import './Indicador.css'

/** Cifra destacada con su ícono, etiqueta y una nota debajo. El tono colorea solo el ícono. */
export default function Indicador({ icono, etiqueta, valor, nota, tono = 'neutro' }: {
  icono: NombreIcono
  etiqueta: string
  valor: ReactNode
  nota?: ReactNode
  tono?: 'neutro' | 'alerta' | 'ok' | 'info'
}) {
  return (
    <div className="indicador">
      <span className={`indicador-icono tono-${tono}`}><Icono nombre={icono} /></span>
      <div>
        <p className="indicador-etiqueta">{etiqueta}</p>
        <p className="indicador-valor">{valor}</p>
        {nota && <p className="indicador-nota">{nota}</p>}
      </div>
    </div>
  )
}
