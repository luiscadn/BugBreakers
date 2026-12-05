import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Aviso, AvisosResultado } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { Icono } from '../../components/Iconos'
import { clasificarMensajes } from '../../components/mensajes'
import BloqueUrgencia from '../../components/Urgencia'
import BotonEscuchar, { armarLectura } from '../../components/Voz'
import LineaDias from '../../components/LineaDias'
import Mosquito from '../../components/Mosquito'
import { guardarSeguimiento, useSeguimiento } from '../../state/seguimiento'
import {
  convieneSeguimiento, guardarRegistro, iniciarSeguimiento, mensajes, registroDeSintomas, signosAlarmaCortos,
  type NivelSintomas, type RespuestasSintomas, type ResultadoSintomas,
} from '../../services'
import { useApp } from '../../state/AppState'

const VISTA: Record<Exclude<NivelSintomas, 'urgencias'>, { titulo: string; fondo: string; acento: string; icono: 'centros' | 'info' }> = {
  consulta_hoy: { titulo: 'Consulta hoy', fondo: 'bg-riesgo-moderado-fondo', acento: 'bg-riesgo-moderado', icono: 'centros' },
  consulta_vigila: { titulo: 'Consulta y vigila', fondo: 'bg-agua', acento: 'bg-turquesa', icono: 'info' },
}

/** Lista de signos de alarma (frase corta del catálogo de la lógica). */
function ListaSignos({ ids }: { ids?: string[] }) {
  const signos = signosAlarmaCortos().filter((s) => !ids || ids.includes(s.id))
  return (
    <ul className="space-y-2">
      {signos.map((s) => (
        <li key={s.id} className="flex items-start gap-3">
          <Icono nombre="alerta" className="mt-0.5 h-5 w-5 shrink-0 text-urgencia" />{s.texto}
        </li>
      ))}
    </ul>
  )
}

export default function ResultadoSintomasPantalla() {
  const { state } = useLocation() as { state: { respuestas: RespuestasSintomas; resultado: ResultadoSintomas } | null }
  const { municipio, celda, pendientes } = useApp()
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)
  if (!state || !municipio) return <Navigate to="/sintomas" replace />

  const { respuestas, resultado } = state
  const M = mensajes()
  const { titular, ajustes, prueba, avisos } = clasificarMensajes(resultado.mensajes, M)
  const signos = signosAlarmaCortos()
  const marcados = signos.filter((x) => resultado.signos_activados.includes(x.id)).map((x) => x.texto)
  const lectura = resultado.nivel === 'urgencias'
    ? armarLectura([titular, marcados.length > 0 && `Marcaste: ${marcados.join(', ')}`, M.no_aines, M.no_diagnostico])
    : armarLectura([
      titular, ...ajustes, prueba && M.recomienda_prueba,
      `Ve a urgencias si aparece alguno de estos signos: ${signos.map((x) => x.texto).join(', ')}`,
      M.no_aines, M.no_diagnostico,
    ])

  const guardar = async (consentimiento: boolean) => {
    setErrorGuardar(null)
    try {
      const registro = registroDeSintomas(respuestas, resultado, { cod_divipola: municipio.cod, celda_geo: celda })
      await guardarRegistro(registro, consentimiento)
      setGuardado({ consentimiento })
    } catch { setErrorGuardar('No pudimos guardar el resultado. Intenta de nuevo.') }
  }

  const cierre = (
    <>
      <AvisosResultado incluir={['noDiagnostico', 'noIbuprofeno']} extra={avisos} />
      <section aria-label="Guardar" className="space-y-3">
        {errorGuardar && <Aviso tipo="error">{errorGuardar}</Aviso>}
        <Consentimiento etiquetaBoton="Guardar resultado" variante="secundario" guardado={guardado} pendientes={pendientes} onGuardar={guardar} />
      </section>
      <Link to="/" className="btn btn-secundario">Volver al inicio</Link>
    </>
  )

  if (resultado.nivel === 'urgencias') {
    return (
      <div className="space-y-8 pt-2">
        <BloqueUrgencia principal titulo={titular}>
          <a href="tel:123" className="btn btn-urgente"><Icono nombre="telefono" /> Llamar al 123</a>
          <BotonEscuchar texto={lectura} auto />
          {resultado.signos_activados.length > 0 && (
            <div className="space-y-2 border-t border-urgencia/20 pt-4">
              <p className="text-label">Marcaste {resultado.signos_activados.length === 1 ? 'este signo de alarma' : 'estos signos de alarma'}:</p>
              <ListaSignos ids={resultado.signos_activados} />
              <p className="text-aux text-petroleo-suave">Un "no sé" en un signo de alarma cuenta como sí: preferimos que te revisen.</p>
            </div>
          )}
          {ajustes.map((m) => <p key={m}>{m}</p>)}
        </BloqueUrgencia>
        <Link to="/centros" className="btn btn-primario">Ver centros de salud</Link>
        {cierre}
      </div>
    )
  }

  const v = VISTA[resultado.nivel]
  return (
    <div className="space-y-8 pt-2">
      <section aria-live="polite" className={`sube-suave rounded-[24px] p-6 shadow-tarjeta ${v.fondo}`}>
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-blanco ${v.acento}`}>
            <Icono nombre={v.icono} className="h-7 w-7" />
          </span>
          <h1>{v.titulo}</h1>
        </div>
        <div className="mt-3"><BotonEscuchar texto={lectura} auto /></div>
        <p className="mt-4 font-display text-h3">{titular}</p>
        {ajustes.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-petroleo/10 pt-4">
            {ajustes.map((m) => <p key={m} className="flex gap-3"><Icono nombre="personas" className="mt-0.5 h-5 w-5 shrink-0" />{m}</p>)}
            <span className="pildora bg-blanco/80">Regla clínica, no IA</span>
          </div>
        )}
      </section>

      {prueba && (
        <section aria-label="Recomendación de prueba" className="tarjeta flex gap-4 border-2 border-turquesa p-5">
          <Icono nombre="prueba" className="h-8 w-8 shrink-0 text-turquesa-texto" />
          <div>
            <h2 className="text-h3">{M.recomienda_prueba}</h2>
            <p className="mt-2 text-petroleo-suave">Tienes fiebre y al menos 2 síntomas típicos. Solo la prueba confirma o descarta el dengue.</p>
          </div>
        </section>
      )}

      <Link to="/centros" className="btn btn-primario">Ver centros de salud cercanos</Link>

      {convieneSeguimiento(respuestas, resultado) && <ActivarSeguimiento respuestas={respuestas} />}

      <section aria-labelledby="vigila" className="rounded-[20px] border-l-[6px] border-urgencia bg-urgencia-fondo p-5">
        <h2 id="vigila" className="text-h3">Ve a urgencias si aparece alguno</h2>
        <p className="mb-3 mt-1 text-aux text-petroleo-suave">Suelen aparecer entre el día 3 y el 7, cuando baja la fiebre.</p>
        <ListaSignos />
        <a href="tel:123" className="btn btn-urgente mt-4"><Icono nombre="telefono" /> Llamar al 123</a>
      </section>

      {cierre}
    </div>
  )
}

/** Ofrece acompañar los días de la fase crítica (3 a 7). Opcional y solo en el teléfono. */
function ActivarSeguimiento({ respuestas }: { respuestas: RespuestasSintomas }) {
  const activo = useSeguimiento()
  const hoy = (respuestas.dias_enfermedad ?? 0) + 1
  return (
    <section aria-labelledby="acompano" className="tarjeta overflow-hidden">
      <div className="flex items-center gap-3 bg-agua px-5 py-4">
        <span className="shrink-0 rounded-full bg-marfil p-1"><Mosquito estado="feliz" tamano={52} /></span>
        <div>
          <h2 id="acompano" className="text-h3">Te acompaño los próximos días</h2>
          <p className="text-aux text-petroleo-suave">Hoy es tu día {hoy} de síntomas.</p>
        </div>
      </div>
      <div className="space-y-4 p-5">
        <p>El dengue se puede complicar <strong>entre el día 3 y el 7</strong>, cuando baja la fiebre, aunque te sientas mejor. Cada vez que abras Arca te pregunto si apareció algún signo de alarma.</p>
        <LineaDias hoy={hoy} />
        {activo ? (
          <Link to="/seguimiento" className="btn btn-secundario"><Icono nombre="check" className="h-5 w-5" />Ya te estoy acompañando: ver seguimiento</Link>
        ) : (
          <button type="button" className="btn btn-primario" onClick={() => guardarSeguimiento(iniciarSeguimiento(respuestas))}>
            Sí, acompáñame
          </button>
        )}
        <p className="text-aux text-petroleo-suave">Se guarda solo en tu teléfono. Puedes terminarlo cuando quieras.</p>
      </div>
    </section>
  )
}
