import { Link } from 'react-router-dom'
import { useApp } from '../state/AppState'

/** Envuelve una pantalla que necesita saber el municipio; si falta, manda a elegirlo. */
export default function RequiereMunicipio({ children }: { children: React.ReactNode }) {
  const { municipio } = useApp()
  if (municipio) return <>{children}</>
  return (
    <div className="space-y-4 pt-4">
      <h1>Primero elige tu municipio</h1>
      <p className="contenedor-info">Lo necesitamos para darte los datos de tu zona. Se guarda solo en tu teléfono.</p>
      <Link to="/" className="btn btn-primario">Elegir municipio</Link>
    </div>
  )
}
