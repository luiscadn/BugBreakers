import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import EstadoVacio from './components/EstadoVacio'
import Layout from './components/Layout'
import Mosquito from './components/Mosquito'
import Inicio from './pages/inicio/Inicio'

/**
 * Carga por pantalla: al abrir la app solo baja el inicio. El resto (mapas con Leaflet, chat de Zancu,
 * cuestionarios…) se descarga al abrir cada pantalla, o antes, cuando el teléfono queda libre.
 * Sin internet funciona igual: la PWA precachea todos estos archivos en la primera visita.
 */
const PANTALLAS = {
  CuestionarioLugar: () => import('./pages/lugar/CuestionarioLugar'),
  ResultadoLugar: () => import('./pages/lugar/ResultadoLugar'),
  Ronda: () => import('./pages/lugar/Ronda'),
  IntroSintomas: () => import('./pages/sintomas/IntroSintomas'),
  CuestionarioSintomas: () => import('./pages/sintomas/CuestionarioSintomas'),
  ResultadoSintomas: () => import('./pages/sintomas/ResultadoSintomas'),
  Seguimiento: () => import('./pages/sintomas/Seguimiento'),
  Centros: () => import('./pages/centros/Centros'),
  MapaDepartamento: () => import('./pages/centros/MapaDepartamento'),
  Reportar: () => import('./pages/reportes/Reportar'),
  MisDatos: () => import('./pages/mis-datos/MisDatos'),
  Chat: () => import('./pages/chat/Chat'),
} satisfies Record<string, () => Promise<{ default: ComponentType }>>

const L = Object.fromEntries(Object.entries(PANTALLAS).map(([k, f]) => [k, lazy(f)])) as unknown as Record<keyof typeof PANTALLAS, ComponentType>

/** Mientras baja una pantalla: Zancu volando (casi nunca se ve: suele estar precargada). */
const Cargando = () => (
  <div role="status" className="flex flex-col items-center gap-2 pt-16 text-petroleo-suave">
    <Mosquito estado="quieto" tamano={72} />
    <span className="text-aux">Cargando…</span>
  </div>
)
const conCarga = (el: ReactNode) => <Suspense fallback={<Cargando />}>{el}</Suspense>

const NoEncontrada = () => (
  <div className="space-y-6 pt-4">
    <h1>No encontramos esa página</h1>
    <EstadoVacio titulo="El enlace no lleva a ninguna pantalla" icono="buscar"
      accion={<Link to="/" className="btn btn-primario">Ir al inicio</Link>}>
      <p>Puede que esté mal escrito o que la página ya no exista. Desde el inicio llegas a todo lo demás.</p>
    </EstadoVacio>
  </div>
)

export default function App() {
  // Precarga en segundo plano cuando el teléfono queda libre: navegar se siente inmediato.
  useEffect(() => {
    const precargar = () => Object.values(PANTALLAS).forEach((f) => { void f().catch(() => undefined) })
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    if (w.requestIdleCallback) w.requestIdleCallback(precargar, { timeout: 4000 })
    else window.setTimeout(precargar, 2500)
  }, [])

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="lugar" element={conCarga(<L.CuestionarioLugar />)} />
        <Route path="lugar/resultado" element={conCarga(<L.ResultadoLugar />)} />
        <Route path="sintomas" element={conCarga(<L.IntroSintomas />)} />
        <Route path="sintomas/preguntas" element={conCarga(<L.CuestionarioSintomas />)} />
        <Route path="sintomas/resultado" element={conCarga(<L.ResultadoSintomas />)} />
        <Route path="centros" element={conCarga(<L.Centros />)} />
        <Route path="mapa" element={conCarga(<L.MapaDepartamento />)} />
        <Route path="reportar" element={conCarga(<L.Reportar />)} />
        <Route path="mis-datos" element={conCarga(<L.MisDatos />)} />
        <Route path="zancu" element={conCarga(<L.Chat />)} />
        <Route path="seguimiento" element={conCarga(<L.Seguimiento />)} />
        <Route path="ronda" element={conCarga(<L.Ronda />)} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  )
}
