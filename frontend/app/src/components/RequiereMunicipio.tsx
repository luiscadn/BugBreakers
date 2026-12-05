import { Link } from 'react-router-dom'
import { useApp } from '../state/AppState'

/** Envuelve una pantalla que necesita saber el municipio; si falta, manda a elegirlo. */
export default function RequiereMunicipio({ children }: { children: React.ReactNode }) {
  const { municipio } = useApp()
  if (municipio) return <>{children}</>
  return (
    <div className="tarjeta space-y-3 text-center">
      <h2 className="text-xl font-bold">Primero elige tu municipio</h2>
      <p className="text-slate-700">Lo necesitamos para darte los datos de tu zona.</p>
      <Link to="/" className="btn btn-primario">Elegir municipio</Link>
    </div>
  )
}
