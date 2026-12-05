import type { ReactNode } from 'react'
import './Pagina.css'

/** Marco de una pantalla: título grande, descripción y acciones a la derecha. */
export default function Pagina({ titulo, descripcion, acciones, children }: {
  titulo: ReactNode
  descripcion?: ReactNode
  acciones?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="pagina">
      <header className="pagina-cabecera">
        <div>
          <h1>{titulo}</h1>
          {descripcion && <p>{descripcion}</p>}
        </div>
        {acciones && <div className="pagina-acciones">{acciones}</div>}
      </header>
      {children}
    </section>
  )
}
