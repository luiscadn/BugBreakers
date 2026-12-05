import { Link } from 'react-router-dom'
import { useApp } from '../state/AppState'
import EstadoVacio from './EstadoVacio'

/** Envuelve una pantalla que necesita saber el municipio; si falta, manda a elegirlo. */
export default function RequiereMunicipio({ children }: { children: React.ReactNode }) {
  const { municipio } = useApp()
  if (municipio) return <>{children}</>
  return (
    <div className="space-y-6 pt-4">
      <h1>Primero elige tu municipio</h1>
      <EstadoVacio titulo="Aún no sabemos dónde estás" icono="zona"
        accion={<Link to="/" className="btn btn-primario">Elegir municipio</Link>}>
        <p>Con tu municipio te mostramos los datos de tu zona. Se guarda solo en tu teléfono.</p>
      </EstadoVacio>
    </div>
  )
}
