import type { ReactNode } from 'react'
import { Icono, type NombreIcono } from './Iconos'

interface Props {
  titulo: string
  children?: ReactNode
  icono?: NombreIcono
  /** Acción que resuelve el estado (botón o enlace). Todo estado vacío ofrece una. */
  accion?: ReactNode
}

/** Estado vacío o de error: dice qué pasó, qué hacer y ofrece una acción (DESIGN.md, "Estados vacíos y errores"). */
export default function EstadoVacio({ titulo, children, icono = 'info', accion }: Props) {
  return (
    <section className="contenedor-info space-y-4" aria-label={titulo}>
      <div className="flex items-start gap-3">
        <Icono nombre={icono} className="mt-0.5 h-6 w-6 shrink-0 text-turquesa-texto" />
        <div className="min-w-0 space-y-1">
          <h2 className="text-h3">{titulo}</h2>
          {children && <div>{children}</div>}
        </div>
      </div>
      {accion && <div className="space-y-3">{accion}</div>}
    </section>
  )
}
