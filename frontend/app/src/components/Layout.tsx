import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useApp } from '../state/AppState'
import { titulo } from '../api/municipios'
import { Icono, type NombreIcono } from './Iconos'
import Bienvenida from './Bienvenida'
import Logo from './Logo'
import Mosquito from './Mosquito'
import { useRonda } from '../state/ronda'
import { progresoRonda, rondaVencida } from '../services'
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

/** Píldora de la ronda semanal: mini anillo de progreso + "2/5". Cuando toca la de la semana, se resalta. */
function PildoraRonda({ hechas, total, toca }: { hechas: number; total: number; toca: boolean }) {
  const pct = total ? hechas / total : 0
  const r = 7
  const c = 2 * Math.PI * r
  return (
    <Link to="/ronda" aria-label={toca ? 'Toca tu ronda de esta semana' : `Tu ronda semanal: ${hechas} de ${total} listas`}
      className={`flex min-h-tactil items-center no-underline`}>
      <span className={`inline-flex items-center gap-1.5 rounded-pill py-1 pl-1.5 pr-3 text-aux font-bold ${toca ? 'bg-brote text-petroleo ring-2 ring-brote/40' : 'bg-agua text-petroleo'}`}>
        {toca ? (
          <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-petroleo text-brote"><Icono nombre="check" className="h-3.5 w-3.5" /></span>
        ) : (
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className="-rotate-90">
            <circle cx="10" cy="10" r={r} fill="none" stroke="#103E4326" strokeWidth="3" />
            <circle cx="10" cy="10" r={r} fill="none" stroke="#287C79" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
          </svg>
        )}
        {toca ? 'Tu ronda' : `Ronda ${hechas}/${total}`}
      </span>
    </Link>
  )
}

export default function Layout() {
  const { municipio, pendientes, enviando, errorEnvio } = useApp()
  const enLinea = useEnLinea()
  const { pathname } = useLocation()
  const ir = useNavigate()
  const ronda = useRonda()
  const tocaRonda = !!ronda && rondaVencida(ronda)
  // "Volver" en todo menos el inicio y los cuestionarios (tienen su propio "Atrás").
  const conVolver = !['/', '/lugar', '/sintomas/preguntas'].includes(pathname)
  // Zancu: el círculo flotante, menos en su propio chat y en los cuestionarios y sus pantallas de entrada.
  // Ahí el botón principal ("Empezar", "Siguiente") va abajo y el círculo lo tapaba.
  const conZancu = !['/zancu', '/lugar', '/sintomas', '/sintomas/preguntas'].includes(pathname)
  // Solo "habla" (el globo de saludo) en el inicio, una vez por sesión.
  const enInicio = pathname === '/'
  const [globo, setGlobo] = useState(false)
  useEffect(() => {
    if (!enInicio) { setGlobo(false); return }
    try { if (sessionStorage.getItem('arca:globo-zancu')) return } catch { return }
    // Se marca como visto solo cuando de verdad aparece (si se sale antes, saluda la próxima vez).
    const a = window.setTimeout(() => {
      setGlobo(true)
      try { sessionStorage.setItem('arca:globo-zancu', '1') } catch { /* modo privado */ }
    }, 3200)
    const b = window.setTimeout(() => setGlobo(false), 9500)
    return () => { window.clearTimeout(a); window.clearTimeout(b) }
  }, [enInicio])
  const volver = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) ir(-1); else ir('/')
  }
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
          <div className="flex items-center gap-2">
            {/* La ronda semanal vive aquí: a un toque desde cualquier pantalla, sin otra tarjeta. */}
            {ronda && <PildoraRonda hechas={progresoRonda(ronda).hechas} total={progresoRonda(ronda).total} toca={tocaRonda} />}
            {/* Estado de envío solo cuando hay algo que contar (sin internet, por enviar, enviando o error). */}
            {estado !== 'al_dia' && <PildoraEnvio estado={estado} pendientes={pendientes} />}
          </div>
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
        {conVolver && (
          <button type="button" onClick={volver} className="-ml-2 mb-3 inline-flex min-h-tactil items-center gap-1 rounded-pill px-2 font-bold text-turquesa-texto hover:bg-agua/60">
            <Icono nombre="atras" className="h-5 w-5" />Volver
          </button>
        )}
        <Outlet />
      </main>

      {conZancu && (
        <div className="pointer-events-none fixed bottom-[calc(64px+env(safe-area-inset-bottom)+14px)] left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 px-4">
          <div className="flex items-end justify-end gap-2">
            {globo && enInicio && (
              <p className="globo-entra pointer-events-auto mb-3 max-w-[200px] rounded-[18px] rounded-br-md bg-petroleo px-4 py-2.5 text-aux font-bold text-marfil shadow-marca">
                ¡Hola! Soy Zancu. Pregúntame lo que quieras sobre el dengue.
              </p>
            )}
            <Link to="/zancu" aria-label="Hablar con Zancu, tu guía contra el dengue"
              className="pointer-events-auto flex h-[68px] w-[68px] items-center justify-center rounded-full bg-blanco shadow-marca ring-4 ring-brote transition-transform duration-claro ease-claro active:scale-95">
              <Mosquito estado="quieto" tamano={60} />
            </Link>
          </div>
        </div>
      )}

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
                    <span className={`relative flex h-8 w-14 items-center justify-center rounded-pill transition-colors duration-claro ease-claro ${isActive ? 'bg-brote text-petroleo' : ''}`}>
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
