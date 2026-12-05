// Barra superior del panel: marca, secciones, buscador, acción principal y sesión.
import { Link, NavLink } from 'react-router-dom'
import { useSesion } from '../sesion'
import BuscadorMunicipio from './BuscadorMunicipio'
import Icono from './Icono'
import './BarraNavegacion.css'

const SECCIONES = [
  { a: '/resumen', texto: 'Resumen' },
  { a: '/mapa', texto: 'Mapa' },
  { a: '/municipio', texto: 'Municipio' },
  { a: '/estadisticas', texto: 'Estadísticas' },
  { a: '/reportes', texto: 'Reportes' },
]

export default function BarraNavegacion() {
  const { sesion, salir } = useSesion()
  return (
    <header className="barra">
      <Link to="/resumen" className="barra-marca" aria-label="Dengue en Claro, ir al resumen">
        <img src="/marca/logo.svg" alt="" />
        <span>
          <strong>Dengue en Claro</strong>
          <small>Inteligencia territorial</small>
        </span>
      </Link>

      <nav className="barra-secciones" aria-label="Secciones del panel">
        {SECCIONES.map((s) => (
          <NavLink key={s.a} to={s.a}>
            {s.texto}
          </NavLink>
        ))}
      </nav>

      <div className="barra-acciones">
        <BuscadorMunicipio />
        <Link to="/exportar" className="barra-principal">
          <Icono nombre="descargar" />
          Exportar
        </Link>
        {sesion && (
          <button type="button" className="barra-salir" onClick={salir} title={`${sesion.email} · ${sesion.rol === 'admin' ? 'Administración' : 'Entidad'}`}>
            <Icono nombre="salir" />
            Salir
          </button>
        )}
      </div>
    </header>
  )
}
