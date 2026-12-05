import type { ReactNode } from 'react'
import './Tabla.css'

/** Tabla del panel: encabezados en mayúsculas pequeñas, filas amplias y desplazamiento horizontal si no cabe. */
export default function Tabla({ children }: { children: ReactNode }) {
  return (
    <div className="tabla">
      <table>{children}</table>
    </div>
  )
}
