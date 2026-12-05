import { NavLink, Outlet } from 'react-router-dom'

const enlaces = [
  { a: '/mapa', texto: 'Mapa y ranking' },
  { a: '/estadisticas', texto: 'Estadísticas' },
  { a: '/reportes', texto: 'Reportes' },
  { a: '/municipio', texto: 'Serie del municipio' },
  { a: '/exportar', texto: 'Exportar' },
]

export default function Layout() {
  return (
    <div className="app">
      <header className="barra">
        <strong>Alerta Dengue · Panel de entidades</strong>
        <nav>
          {enlaces.map((e) => (
            <NavLink key={e.a} to={e.a}>
              {e.texto}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}
