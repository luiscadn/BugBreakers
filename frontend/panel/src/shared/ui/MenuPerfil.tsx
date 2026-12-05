// Menú del perfil en la barra: quién entró, con qué rol, qué municipios ve y hasta cuándo dura la sesión.
// Todo sale de la sesión y de /v1/municipios; no hay API propia.
import { useEffect, useId, useRef, useState } from 'react'
import { titulo, useMisMunicipios } from '../municipios'
import { useSesion } from '../sesion'
import Icono from './Icono'
import './MenuPerfil.css'

const fechaHora = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
const MAXIMO_LISTA = 8

/** "maria.cuervo@x.co" → nombre "Maria" e iniciales "MC"; "demo@x.co" → "Demo" y "DE". */
export function identidad(email: string): { nombre: string; iniciales: string } {
  const partes = email.split('@')[0].split(/[._-]+/).filter(Boolean)
  const primera = partes[0] ?? 'usuario'
  const iniciales = partes.length > 1 ? partes[0][0] + partes[1][0] : primera.slice(0, 2)
  return { nombre: primera.charAt(0).toUpperCase() + primera.slice(1), iniciales: iniciales.toUpperCase() }
}

export default function MenuPerfil() {
  const { sesion, salir } = useSesion()
  const { municipios, restringido, cargando } = useMisMunicipios()
  const [abierto, setAbierto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const idPanel = useId()

  // Se cierra con Esc (devolviendo el foco al botón) y con clic o foco fuera del menú.
  useEffect(() => {
    if (!abierto) return
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false)
        boton.current?.focus()
      }
    }
    const afuera = (e: Event) => {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('keydown', alTeclear)
    document.addEventListener('mousedown', afuera)
    document.addEventListener('focusin', afuera)
    return () => {
      document.removeEventListener('keydown', alTeclear)
      document.removeEventListener('mousedown', afuera)
      document.removeEventListener('focusin', afuera)
    }
  }, [abierto])

  if (!sesion) return null
  const { nombre, iniciales } = identidad(sesion.email)
  const rol = sesion.rol === 'admin' ? 'Administración' : 'Entidad'

  return (
    <div className="perfil" ref={raiz}>
      <button ref={boton} type="button" className="perfil-boton" aria-expanded={abierto} aria-controls={idPanel} onClick={() => setAbierto(!abierto)}>
        <span className="perfil-avatar" aria-hidden="true">{iniciales}</span>
        <span className="perfil-nombre">{nombre}</span>
        <span className="solo-lectores">, abrir el menú del perfil</span>
        <Icono nombre="chevron" />
      </button>

      {abierto && (
        <div id={idPanel} className="perfil-panel" role="group" aria-label="Perfil">
          <div className="perfil-cabecera">
            <span className="perfil-avatar grande" aria-hidden="true">{iniciales}</span>
            <div>
              <strong>{sesion.email}</strong>
              <span>{rol}</span>
            </div>
          </div>

          <dl>
            <dt>Municipios asignados</dt>
            <dd>
              {!restringido ? (
                'Todos los municipios'
              ) : cargando ? (
                'Cargando…'
              ) : (
                <ul>
                  {municipios.slice(0, MAXIMO_LISTA).map((m) => (
                    <li key={m.cod_divipola}>{titulo(m.nombre)} <small>{titulo(m.departamento)}</small></li>
                  ))}
                  {municipios.length > MAXIMO_LISTA && <li>y {municipios.length - MAXIMO_LISTA} más</li>}
                  {municipios.length === 0 && <li>{sesion.municipios.join(', ')}</li>}
                </ul>
              )}
            </dd>
            <dt>La sesión dura hasta</dt>
            <dd>{fechaHora.format(new Date(sesion.expira_en))}</dd>
          </dl>

          <button type="button" className="btn btn-secundario perfil-salir" onClick={salir}>
            <Icono nombre="salir" /> Salir
          </button>
        </div>
      )}
    </div>
  )
}
