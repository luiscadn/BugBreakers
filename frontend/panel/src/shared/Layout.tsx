import { NavLink, Outlet } from 'react-router-dom'
import { useSesion } from './sesion'

const enlaces = [
  { a: '/mapa', texto: 'Mapa y ranking' },
  { a: '/municipio', texto: 'Serie del municipio' },
  { a: '/estadisticas', texto: 'Estadísticas' },
  { a: '/reportes', texto: 'Reportes' },
  { a: '/exportar', texto: 'Exportar' },
]

export default function Layout() {
  const { sesion, salir } = useSesion()
  return (
    <div className="app">
      <header className="barra">
        <span className="marca">
          <img src="/marca/logo.svg" alt="" />
          <strong>Dengue en Claro</strong>
          <span>Panel de entidades</span>
        </span>
        <nav>
          {enlaces.map((e) => (
            <NavLink key={e.a} to={e.a}>
              {e.texto}
            </NavLink>
          ))}
        </nav>
        {sesion && (
          <div className="usuario">
            <span>
              {sesion.email} · {sesion.rol === 'admin' ? 'Administración' : 'Entidad'}
            </span>
            <button type="button" onClick={salir}>Salir</button>
          </div>
        )}
      </header>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}
