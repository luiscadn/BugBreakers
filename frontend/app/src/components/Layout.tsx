import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useApp } from '../state/AppState'
import { titulo } from '../api/municipios'
import { Icono, type NombreIcono } from './Iconos'
import Bienvenida from './Bienvenida'
import Logo from './Logo'
import PildoraEstado from './PildoraEstado'
import { estadoEnvio, textoEnvio, type EstadoEnvio } from './estadoEnvio'
import { useEnLinea } from './useEnLinea'

const NAV: { a: string; t: string; i: NombreIcono; fin?: boolean }[] = [
  { a: '/', t: 'Inicio', i: 'inicio', fin: true },
  { a: '/lugar', t: 'Mi zona', i: 'zona' },
  { a: '/sintomas', t: 'Síntomas', i: 'sintomas' },
  { a: '/centros', t: 'Centros', i: 'centros' },
  { a: '/reportar', t: 'Reportar', i: 'reportar' },
]

function PildoraEnvio({ estado, pendientes }: { estado: EstadoEnvio; pendientes: number }) {
  const texto = textoEnvio(estado, pendientes)
  const detalle = estado === 'sin_internet' && pendientes > 0 ? `, ${pendientes} por enviar` : ''
  return (
    <Link to="/mis-datos" className="flex min-h-tactil items-center" aria-label={`${texto}${detalle}. Abrir mis datos`}>
      <PildoraEstado estado={estado} pendientes={pendientes} />
    </Link>
  )
}

export default function Layout() {
  const { municipio, pendientes, enviando, errorEnvio } = useApp()
  const enLinea = useEnLinea()
  const { pathname } = useLocation()
  const estado = estadoEnvio({ enLinea, pendientes, enviando, errorEnvio })

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col bg-marfil">
      <Bienvenida />
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-blanco focus:p-3">
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-30 border-b border-petroleo/[.06] bg-marfil/85 px-5 pt-[max(0.25rem,env(safe-area-inset-top))] backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex min-h-tactil items-center text-petroleo no-underline" aria-label="Arca, ir al inicio">
            <Logo tamano={34} />
          </Link>
          <PildoraEnvio estado={estado} pendientes={pendientes} />
        </div>
        {/* En Inicio con municipio elegido, el municipio ya está en el hero: no se repite. */}
        {!(pathname === '/' && municipio) && (
          <Link to="/" className="-mt-2 flex min-h-tactil items-center gap-2 truncate pb-1 text-aux text-petroleo-suave no-underline">
            <Icono nombre="zona" className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {municipio ? `${titulo(municipio.nombre)}, ${titulo(municipio.depto)}` : 'Elige tu municipio'}
            </span>
          </Link>
        )}
      </header>

      <main id="contenido" className="flex-1 px-5 pb-[calc(64px+env(safe-area-inset-bottom)+24px)] pt-4">
        <Outlet />
      </main>

      <nav aria-label="Navegación principal"
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-petroleo/[.06] bg-blanco/90 pb-[env(safe-area-inset-bottom)] shadow-flota backdrop-blur-md">
        <ul className="grid h-16 grid-cols-5">
          {NAV.map((n) => (
            <li key={n.a}>
              <NavLink to={n.a} end={n.fin}
                className={({ isActive }) =>
                  `flex h-16 flex-col items-center justify-center gap-0.5 px-1 text-aux no-underline ${isActive ? 'font-bold text-petroleo' : 'text-petroleo-suave'}`}>
                {({ isActive }) => (
                  <>
                    <span className={`flex h-8 w-14 items-center justify-center rounded-pill transition-colors duration-claro ease-claro ${isActive ? 'bg-brote text-petroleo' : ''}`}>
                      <Icono nombre={n.i} />
                    </span>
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
