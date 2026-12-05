import type { ReactNode } from 'react'
import './Tarjeta.css'

/** Contenedor blanco redondeado con título, descripción y una acción opcional arriba a la derecha. */
export default function Tarjeta({ titulo, descripcion, accion, children, relleno = true }: {
  titulo?: ReactNode
  descripcion?: ReactNode
  accion?: ReactNode
  children: ReactNode
  /** `false` para contenido que va de borde a borde, como una tabla. */
  relleno?: boolean
}) {
  return (
    <section className={`tarjeta${relleno ? '' : ' tarjeta-sin-relleno'}`}>
      {(titulo || accion) && (
        <header className="tarjeta-cabecera">
          <div>
            {titulo && <h2>{titulo}</h2>}
            {descripcion && <p>{descripcion}</p>}
          </div>
          {accion}
        </header>
      )}
      {children}
    </section>
  )
}
