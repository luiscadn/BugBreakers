import { useEffect, useState } from 'react'
import { LOGO_SRC } from './Logo'
import Ondas from './Ondas'

const CLAVE = 'arca:bienvenida'
const DURACION_MS = 2600
const SALIDA_MS = 450

/** ¿Ya se mostró en esta sesión? (cada vez que se abre la app de nuevo, vuelve a salir). */
function yaVista(): boolean {
  try { return sessionStorage.getItem(CLAVE) === '1' } catch { return false }
}

/**
 * Pantalla de bienvenida: logo grande con ondas que se expanden, nombre y eslogan.
 * Sale al abrir la app, se cierra sola o al tocar, y no bloquea a lectores de pantalla (el contenido está debajo).
 */
export default function Bienvenida() {
  const [estado, setEstado] = useState<'visible' | 'saliendo' | 'oculta'>(() => (yaVista() ? 'oculta' : 'visible'))

  useEffect(() => {
    if (estado !== 'visible') return
    try { sessionStorage.setItem(CLAVE, '1') } catch { /* modo privado */ }
    const corto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const t = window.setTimeout(() => setEstado('saliendo'), corto ? 1200 : DURACION_MS)
    return () => window.clearTimeout(t)
  }, [estado])

  useEffect(() => {
    if (estado !== 'saliendo') return
    const t = window.setTimeout(() => setEstado('oculta'), SALIDA_MS)
    return () => window.clearTimeout(t)
  }, [estado])

  if (estado === 'oculta') return null
  return (
    <div role="presentation" onClick={() => setEstado('saliendo')}
      className={`bienvenida fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden bg-petroleo px-8 text-center ${estado === 'saliendo' ? 'bienvenida-sale' : ''}`}>
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,#1B5A5E_0%,#103E43_55%,#0A2D31_100%)]" />

      <div className="relative flex h-[340px] w-[340px] items-center justify-center">
        <Ondas animadas className="absolute inset-0" />
        <img src={LOGO_SRC} alt="" width={170} height={214} className="logo-entra relative drop-shadow-[0_18px_30px_rgba(0,0,0,0.35)]" />
      </div>

      <h1 translate="no" className="texto-entra relative font-display text-[64px] font-extrabold leading-[64px] tracking-[-0.04em] text-marfil">
        Arca
      </h1>
      <p className="texto-entra relative mt-3 font-display text-h3 text-brote" style={{ animationDelay: '220ms' }}>
        Entiende el riesgo.<br />Actúa a tiempo.
      </p>

      <div className="texto-entra absolute bottom-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3" style={{ animationDelay: '420ms' }}>
        <div className="flex gap-2">
          <span className="rounded-pill border border-marfil/25 px-3 py-1 text-aux text-marfil/85">Funciona sin internet</span>
          <span className="rounded-pill border border-marfil/25 px-3 py-1 text-aux text-marfil/85">Sin registro</span>
        </div>
        <p className="text-aux text-marfil/55">Hackathon Innovando contra el dengue, 2026</p>
      </div>
    </div>
  )
}
