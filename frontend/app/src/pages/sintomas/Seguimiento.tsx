import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icono } from '../../components/Iconos'
import { Ilustracion, type NombreIlustracion } from '../../components/Ilustraciones'
import LineaDias from '../../components/LineaDias'
import Mosquito from '../../components/Mosquito'
import Ondas from '../../components/Ondas'
import BloqueUrgencia from '../../components/Urgencia'
import BotonEscuchar, { armarLectura } from '../../components/Voz'
import { chequeoDeHoy, diaDeEnfermedad, fase, mensajeFase, mensajes, signosAlarmaCortos } from '../../services'
import { cerrarSeguimiento, chequear, useSeguimiento } from '../../state/seguimiento'

/** Chequeo diario de la fase crítica: ¿apareció algún signo de alarma hoy? */
export default function SeguimientoPantalla() {
  const s = useSeguimiento()
  const M = mensajes()
  const signos = signosAlarmaCortos()
  const [marcados, setMarcados] = useState<Set<string>>(new Set())
  const [respuesta, setRespuesta] = useState<null | 'con' | 'sin'>(null)
  const [reabrir, setReabrir] = useState(false)

  if (!s) {
    return (
      <div className="space-y-6">
        <section className="tarjeta flex flex-col items-center p-6 text-center">
          <Mosquito estado="feliz" tamano={96} />
          <h1 className="mt-3 text-h2">No tienes un seguimiento activo</h1>
          <p className="mt-2 text-petroleo-suave">Cuando revises tus síntomas y tengas fiebre, te acompaño los días de más cuidado.</p>
          <Link to="/sintomas" className="btn btn-primario mt-5">Revisar mis síntomas</Link>
        </section>
      </div>
    )
  }

  const dia = diaDeEnfermedad(s)
  const f = fase(dia)
  const m = mensajeFase(dia)
  const hecho = chequeoDeHoy(s)
  const mostrarResultado = reabrir ? null : respuesta ?? (hecho ? (hecho.con_signos ? 'con' : 'sin') : null)

  const alternar = (id: string) => setMarcados((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const responder = (con: boolean) => { chequear(con); setRespuesta(con ? 'con' : 'sin'); setReabrir(false); setMarcados(new Set()) }

  const lectura = armarLectura([
    m.titulo, m.texto,
    !mostrarResultado && `¿Apareció hoy alguno de estos signos? ${signos.map((x) => x.texto).join(', ')}`,
    mostrarResultado === 'con' && M.urgencias,
    mostrarResultado === 'sin' && `Bien. Hoy, día ${dia}, sin signos de alarma. ${m.cuidados.join(' ')}`,
  ])

  return (
    <div className="space-y-6">
      <section className="bloque-marca sube-suave px-6 pb-6 pt-7">
        <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <p className="pt-2 text-aux font-bold text-brote">Seguimiento de tu dengue</p>
            <BotonEscuchar texto={lectura} auto oscuro />
          </div>
          <h1 className="mt-2 text-h1">{m.titulo}</h1>
          <p className="mt-2 text-marfil/85">{m.texto}</p>
          {s.inicio_aproximado && <p className="mt-2 text-aux text-marfil/60">Contamos desde el día que revisaste tus síntomas, porque no sabías cuándo empezaron.</p>}
          <div className="mt-5 rounded-[20px] bg-black/[.14] px-3 py-3 ring-1 ring-marfil/[.08]">
            <LineaDias hoy={dia} chequeos={s.chequeos} oscuro />
          </div>
        </div>
      </section>

      {mostrarResultado === 'con' && (
        <div className="space-y-4">
          <BloqueUrgencia principal titulo={M.urgencias}>
            <a href="tel:123" className="btn btn-urgente"><Icono nombre="telefono" /> Llamar al 123</a>
            <p>Un signo de alarma en la fase crítica puede ser el inicio de un dengue grave. No esperes a mañana.</p>
          </BloqueUrgencia>
          <Link to="/centros" className="btn btn-primario">Ver centros de salud con urgencias</Link>
          <p className="contenedor-info">{M.no_aines}</p>
        </div>
      )}

      {mostrarResultado === 'sin' && (
        <section className="tarjeta space-y-4 p-5">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-riesgo-bajo-fondo text-riesgo-bajo"><Icono nombre="check" className="h-6 w-6" /></span>
            <div>
              <h2 className="text-h3">Día {dia}: sin signos de alarma</h2>
              <p className="text-aux text-petroleo-suave">Mañana te vuelvo a preguntar. Si aparece uno antes, ve a urgencias.</p>
            </div>
          </div>
          {m.cuidados.length > 0 && (
            <ul className="space-y-2 border-t border-petroleo/10 pt-4">
              {m.cuidados.map((c) => <li key={c} className="flex gap-3"><Icono nombre="gota" className="mt-0.5 h-5 w-5 shrink-0 text-turquesa-texto" />{c}</li>)}
            </ul>
          )}
          <p className="contenedor-info text-aux">{M.no_aines}</p>
          <button type="button" className="btn-fantasma -ml-3" onClick={() => { setRespuesta(null); setReabrir(true) }}>Me cambió algo: revisar otra vez</button>
        </section>
      )}

      {!mostrarResultado && (
        <section aria-labelledby="hoy" className="space-y-4">
          <div>
            <h2 id="hoy" className="text-h2">¿Apareció hoy alguno de estos?</h2>
            <p className="text-petroleo-suave">Toca los que tengas. Si no tienes ninguno, toca el botón de abajo.</p>
          </div>
          <div className="grid grid-cols-2 gap-3" role="group" aria-label="Signos de alarma">
            {signos.map((x) => {
              const activa = marcados.has(x.id)
              return (
                <button key={x.id} type="button" aria-pressed={activa} onClick={() => alternar(x.id)}
                  className={`relative flex flex-col items-center rounded-[20px] border-2 px-2 pb-3 pt-3 transition-all duration-claro ease-claro active:scale-[0.97] ${activa ? 'border-urgencia bg-urgencia-fondo' : 'border-transparent bg-blanco shadow-tarjeta'}`}>
                  <span aria-hidden="true" className={`absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full border-2 ${activa ? 'border-urgencia bg-urgencia text-blanco' : 'border-petroleo/20 bg-blanco'}`}>
                    {activa && <Icono nombre="check" className="h-4 w-4" />}
                  </span>
                  <Ilustracion nombre={x.id as NombreIlustracion} className="h-20 w-full" />
                  <span className="mt-1 text-center text-aux font-bold leading-tight">{x.texto}</span>
                </button>
              )
            })}
          </div>
          {marcados.size > 0
            ? <button type="button" className="btn btn-urgente" onClick={() => responder(true)}><Icono nombre="alerta" className="h-5 w-5" />Sí, apareció ({marcados.size})</button>
            : <button type="button" className="btn btn-primario" onClick={() => responder(false)}><Icono nombre="check" className="h-5 w-5" />No apareció ninguno</button>}
          <p className="text-aux text-petroleo-suave">Si no estás seguro de alguno, márcalo: es mejor que te revisen.</p>
        </section>
      )}

      {s.chequeos.length > 0 && (
        <section aria-labelledby="historial" className="tarjeta p-5">
          <h2 id="historial" className="text-h3">Tus chequeos</h2>
          <ul className="mt-3 space-y-2">
            {s.chequeos.map((c) => (
              <li key={c.fecha} className="flex items-center justify-between gap-3">
                <span>Día {c.dia}{c.dia >= 3 && c.dia <= 7 ? ' (fase crítica)' : ''}</span>
                <span className={`pildora ${c.con_signos ? 'pildora-error' : 'pildora-agua'}`}>
                  <Icono nombre={c.con_signos ? 'alerta' : 'check'} className="h-4 w-4" />{c.con_signos ? 'Con signos' : 'Sin signos'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        {f !== 'critica' && (
          <button type="button" className="btn btn-secundario" onClick={cerrarSeguimiento}>Ya me recuperé: terminar seguimiento</button>
        )}
        <p className="flex items-start gap-3 text-aux text-petroleo-suave">
          <Icono nombre="escudo" className="h-5 w-5 shrink-0" />El seguimiento se queda solo en tu teléfono. No se envía a nadie. {M.no_diagnostico}
        </p>
      </section>
    </div>
  )
}
