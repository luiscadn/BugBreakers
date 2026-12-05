import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useApp } from '../state/AppState'
import { titulo } from '../api/municipios'
import { Icono, type NombreIcono } from './Iconos'
import Logo from './Logo'
import { estadoEnvio, textoEnvio, type EstadoEnvio } from './estadoEnvio'
import { useEnLinea } from './useEnLinea'

const NAV: { a: string; t: string; i: NombreIcono; fin?: boolean }[] = [
  { a: '/', t: 'Inicio', i: 'inicio', fin: true },
  { a: '/lugar', t: 'Mi zona', i: 'zona' },
  { a: '/sintomas', t: 'Síntomas', i: 'sintomas' },
  { a: '/centros', t: 'Centros', i: 'centros' },
  { a: '/reportar', t: 'Reportar', i: 'reportar' },
]

const CLASE_PILDORA: Record<EstadoEnvio, string> = {
  al_dia: 'pildora-agua',
  pendientes: 'pildora-borde',
  enviando: 'pildora-agua',
  sin_internet: 'pildora-gris',
  error: 'pildora-error',
}

function PildoraEnvio({ estado, pendientes }: { estado: EstadoEnvio; pendientes: number }) {
  const texto = textoEnvio(estado, pendientes)
  const detalle = estado === 'sin_internet' && pendientes > 0 ? `, ${pendientes} por enviar` : ''
  return (
    <Link to="/mis-datos" className="flex min-h-tactil items-center" aria-label={`${texto}${detalle}. Abrir mis datos`}>
      <span role="status" aria-live="polite" className={`pildora ${CLASE_PILDORA[estado]}`}>
        {(estado === 'al_dia' || estado === 'enviando') && (
          <span aria-hidden="true" className={`punto ${estado === 'enviando' ? 'punto-pulso' : ''}`} />
        )}
        {estado === 'sin_internet' && <Icono nombre="nube" className="h-4 w-4" />}
        {estado === 'error' && <Icono nombre="alerta" className="h-4 w-4" />}
        {texto}
      </span>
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
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-blanco focus:p-3">
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-30 bg-marfil px-5 pt-[max(0.25rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex min-h-tactil items-center text-petroleo no-underline" aria-label="Dengue en Claro, ir al inicio">
            <Logo tamano={28} />
          </Link>
          <PildoraEnvio estado={estado} pendientes={pendientes} />
        </div>
        <Link to="/" className="-mt-2 flex min-h-tactil items-center gap-2 truncate pb-1 text-aux text-petroleo-suave no-underline">
          <Icono nombre="zona" className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {municipio ? `${titulo(municipio.nombre)}, ${titulo(municipio.depto)}` : 'Elige tu municipio'}
          </span>
        </Link>
      </header>

      <main id="contenido" className="flex-1 px-5 pb-[calc(64px+env(safe-area-inset-bottom)+24px)] pt-4">
        <Outlet />
      </main>

      <nav aria-label="Navegación principal"
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 bg-marfil pb-[env(safe-area-inset-bottom)] shadow-flota">
        <ul className="grid h-16 grid-cols-5">
          {NAV.map((n) => (
            <li key={n.a}>
              <NavLink to={n.a} end={n.fin}
                className={({ isActive }) =>
                  `flex h-16 flex-col items-center justify-center gap-0.5 px-1 text-aux no-underline ${isActive ? 'font-bold text-petroleo' : 'text-petroleo-suave'}`}>
                {({ isActive }) => (
                  <>
                    <span className={`flex h-8 w-14 items-center justify-center rounded-pill transition-colors duration-claro ease-claro ${isActive ? 'bg-agua' : ''}`}>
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
