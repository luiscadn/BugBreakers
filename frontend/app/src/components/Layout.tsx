import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useApp } from '../state/AppState'
import { titulo } from '../api/municipios'
import { Icono, type NombreIcono } from './Iconos'
import { useEnLinea } from './useEnLinea'

const NAV: { a: string; t: string; i: NombreIcono; fin?: boolean }[] = [
  { a: '/', t: 'Inicio', i: 'inicio', fin: true },
  { a: '/lugar', t: 'Mi zona', i: 'zona' },
  { a: '/sintomas', t: 'Síntomas', i: 'sintomas' },
  { a: '/centros', t: 'Centros', i: 'centros' },
  { a: '/reportar', t: 'Reportar', i: 'reportar' },
]

export default function Layout() {
  const { municipio, pendientes } = useApp()
  const enLinea = useEnLinea()
  const { pathname } = useLocation()

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-slate-50 shadow-sm">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-30 border-b border-marca-800 bg-marca-700 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-white">
        <div className="flex items-center justify-between gap-2">
          <Link to="/" className="min-h-tactil flex items-center text-lg font-bold">Alerta Dengue</Link>
          <Link to="/mis-datos" className="min-h-tactil flex items-center rounded-lg px-2 text-sm font-semibold underline-offset-2 hover:underline"
            aria-label={`${pendientes} registros pendientes por enviar. Abrir mis datos`}>
            {pendientes} {pendientes === 1 ? 'pendiente' : 'pendientes'}
          </Link>
        </div>
        <div className="flex items-center justify-between gap-2 text-sm text-marca-100">
          <Link to="/" className="flex min-h-tactil items-center truncate underline-offset-2 hover:underline">
            {municipio ? `${titulo(municipio.nombre)} · ${titulo(municipio.depto)}` : 'Elige tu municipio'}
          </Link>
          <span role="status" className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${enLinea ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
            {enLinea ? 'Con internet' : 'Sin internet'}
          </span>
        </div>
      </header>

      <main id="contenido" className="flex-1 px-4 pb-28 pt-4">
        <Outlet />
      </main>

      <nav aria-label="Navegación principal"
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-5">
          {NAV.map((n) => (
            <li key={n.a}>
              <NavLink to={n.a} end={n.fin}
                className={({ isActive }) =>
                  `flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold ${isActive ? 'text-marca-700' : 'text-slate-600'}`}>
                {({ isActive }) => (
                  <>
                    <span className={`rounded-full px-4 py-0.5 ${isActive ? 'bg-marca-100' : ''}`}><Icono nombre={n.i} /></span>
                    {n.t}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
