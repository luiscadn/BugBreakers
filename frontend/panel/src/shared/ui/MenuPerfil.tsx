// Menú del perfil en la barra: quién entró, con qué rol, qué municipios ve y hasta cuándo dura la sesión.
// Todo sale de la sesión y de /v1/municipios; no hay API propia.
import { useEffect, useId, useRef, useState } from 'react'
import { titulo, useMisMunicipios, type Municipio } from '../municipios'
import { useSesion } from '../sesion'
import Icono from './Icono'
import './MenuPerfil.css'

const fechaHora = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
// Hasta este número se nombran los municipios de cada departamento; con más, solo se cuentan.
const NOMBRES_POR_DEPTO = 4

/** Municipios agrupados por departamento, el de más municipios primero (una gobernación puede tener 40). */
export function porDepartamento(municipios: Municipio[]): { departamento: string; nombres: string[] }[] {
  const grupos = new Map<string, string[]>()
  for (const m of municipios) grupos.set(m.departamento, [...(grupos.get(m.departamento) ?? []), m.nombre])
  return [...grupos].map(([departamento, nombres]) => ({ departamento, nombres: nombres.sort((a, b) => a.localeCompare(b, 'es')) }))
    .sort((a, b) => b.nombres.length - a.nombres.length || a.departamento.localeCompare(b.departamento, 'es'))
}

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
  const grupos = porDepartamento(municipios)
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
                <>
                  <span className="perfil-conteo">
                    {municipios.length} {municipios.length === 1 ? 'municipio' : 'municipios'}
                    {grupos.length > 1 && ` en ${grupos.length} departamentos`}
                  </span>
                  <ul className="perfil-deptos">
                    {grupos.map((g) => (
                      <li key={g.departamento}>
                        <b>{titulo(g.departamento)}</b>
                        <small>{g.nombres.length > NOMBRES_POR_DEPTO ? `${g.nombres.length} municipios` : g.nombres.map(titulo).join(', ')}</small>
                      </li>
                    ))}
                    {municipios.length === 0 && <li>{sesion.municipios.join(', ')}</li>}
                  </ul>
                  {grupos.some((g) => g.nombres.length > NOMBRES_POR_DEPTO) && (
                    <details className="perfil-todos">
                      <summary>Ver la lista completa</summary>
                      <ul>{municipios.map((m) => <li key={m.cod_divipola}>{titulo(m.nombre)}</li>)}</ul>
                    </details>
                  )}
                </>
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
