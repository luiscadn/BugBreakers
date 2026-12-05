import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Aviso } from '../../components/Avisos'
import EstadoVacio from '../../components/EstadoVacio'
import HojaInferior from '../../components/HojaInferior'
import { Icono, type NombreIcono } from '../../components/Iconos'
import PildoraEstado from '../../components/PildoraEstado'
import { resumenEnvio } from '../../components/enlaces'
import { estadoEnvio, type EstadoEnvio } from '../../components/estadoEnvio'
import { diasDesde, fechaHora, fechaLarga } from '../../components/formato'
import { useEnLinea } from '../../components/useEnLinea'
import { borrarMisDatos, enviarAhora, listarRegistros, type EstadoSync } from '../../services'
import { borrarEstadosReportes, consultarEstadosReportes, estadosGuardados, TEXTO_ESTADO, type EstadoReporte } from '../../api/estadosReportes'
import Ondas from '../../components/Ondas'
import { borrarSeguimiento } from '../../state/seguimiento'
import { borrarRonda } from '../../state/ronda'
import { borrarAvance } from '../../components/Flujo'
import { titulo as tituloMunicipio } from '../../api/municipios'
import { useApp } from '../../state/AppState'
import type { Registro } from '../../types'

// Estado de cada registro: símbolo + palabra (el color solo refuerza).
const ESTADO: Record<EstadoSync, { t: string; clase: string; icono: NombreIcono }> = {
  local: { t: 'Solo en tu teléfono', clase: 'pildora-gris', icono: 'datos' },
  pendiente: { t: 'Por enviar', clase: 'pildora-borde', icono: 'enviar' },
  enviado: { t: 'Enviado', clase: 'pildora-agua', icono: 'check' },
  error: { t: 'No se pudo enviar', clase: 'pildora-error', icono: 'alerta' },
}

const NIVELES: Record<string, string> = {
  bajo: 'Riesgo bajo', medio: 'Riesgo moderado', alto: 'Riesgo alto',
  urgencias: 'Urgencias', consulta_hoy: 'Consultar hoy', consulta_vigila: 'Consultar y vigilar',
}
const TIPOS_REPORTE: Record<string, string> = { casos_en_zona: 'Personas enfermas en la zona', criadero: 'Criadero', fumigacion_pendiente: 'Fumigación pendiente' }

function describir(r: Registro): { titulo: string; detalle: string; icono: NombreIcono; color: string } {
  if (r.tipo === 'evaluacion_lugar') return { titulo: 'Riesgo de mi zona', detalle: NIVELES[r.nivel], icono: 'zona', color: 'bg-agua text-turquesa-texto' }
  if (r.tipo === 'test_sintomas') return { titulo: 'Cuestionario de síntomas', detalle: NIVELES[r.nivel], icono: 'sintomas', color: 'bg-urgencia-fondo text-urgencia' }
  return { titulo: 'Reporte', detalle: TIPOS_REPORTE[r.tipo_reporte] ?? r.tipo_reporte, icono: 'reportar', color: 'bg-[#FBE3CF] text-[#7A3E12]' }
}

const GUARDAMOS = ['Tus respuestas y resultados', 'Tu municipio', 'Tu zona aproximada (1 km), si la diste', 'Tu seguimiento y tu ronda semanal (no se envían)']
const NO_GUARDAMOS = ['Tu nombre ni tu documento', 'Tu teléfono ni tu correo', 'Tu dirección exacta']

function explicacion(estado: EstadoEnvio, n: number): string {
  const registros = n === 1 ? '1 registro' : `${n} registros`
  switch (estado) {
    case 'al_dia': return 'No tienes nada por enviar.'
    case 'pendientes': return `${registros} por enviar. Se envían solos al abrir la app con internet, o ahora mismo con el botón.`
    case 'enviando': return `Estamos enviando ${registros}. Puedes seguir usando la app.`
    case 'sin_internet': return n > 0 ? `${registros} por enviar. Se enviarán solos cuando vuelva el internet.` : 'Sin internet la app sigue funcionando con lo guardado.'
    case 'error': return `No se pudo enviar. ${registros} siguen guardados y se reintentará solo.`
  }
}

export default function MisDatos() {
  const { pendientes, paquete, municipio, olvidarMunicipio, enviando: enviandoAuto, errorEnvio } = useApp()
  const enLinea = useEnLinea()
  const [registros, setRegistros] = useState<Registro[]>([])
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState<{ tipo: 'info' | 'alerta' | 'error'; texto: string } | null>(null)
  const [confirmar, setConfirmar] = useState(false)

  const cargar = useCallback(() => { listarRegistros().then(setRegistros).catch(() => undefined) }, [])
  useEffect(() => {
    cargar()
    window.addEventListener('registros-cambiaron', cargar)
    return () => window.removeEventListener('registros-cambiaron', cargar)
  }, [cargar])

  // En qué va cada reporte enviado: lo que la entidad de salud marcó en su panel. Sin internet se ve lo último que se supo.
  const [estados, setEstados] = useState<Record<string, EstadoReporte>>(estadosGuardados)
  const idsEnviados = registros.filter((r) => r.tipo === 'reporte' && r.estado_sync === 'enviado').map((r) => r.id).join(',')
  useEffect(() => {
    if (!idsEnviados || !enLinea) return
    const control = new AbortController()
    consultarEstadosReportes(idsEnviados.split(','), control.signal).then(setEstados).catch(() => undefined)
    return () => control.abort()
  }, [idsEnviados, enLinea])

  const estado = estadoEnvio({ enLinea, pendientes, enviando: enviando || enviandoAuto, errorEnvio })
  const sinEnviar = enviando || pendientes === 0 || !enLinea
  const motivoDeshabilitado = enviando ? '' : pendientes === 0 ? 'No hay nada por enviar.' : !enLinea ? 'Sin internet no se puede enviar ahora. Se enviará solo cuando vuelva.' : ''

  const enviar = async () => {
    setEnviando(true); setMensaje(null)
    try {
      setMensaje(resumenEnvio(await enviarAhora()))
    } catch { setMensaje({ tipo: 'error', texto: 'No se pudo enviar. Tus registros siguen guardados y se reintentará más tarde.' }) }
    finally { setEnviando(false) }
  }

  const borrar = async () => {
    await borrarMisDatos()
    borrarSeguimiento(); borrarRonda(); borrarAvance('lugar'); borrarAvance('sintomas'); borrarEstadosReportes(); setEstados({})
    try { sessionStorage.removeItem('arca:chat') } catch { /* modo privado */ }
    olvidarMunicipio()
    setConfirmar(false)
    setMensaje({ tipo: 'info', texto: 'Borramos todo lo guardado en este teléfono.' })
  }

  const edad = diasDesde(paquete?.generado_en)
  const noEnviados = registros.filter((r) => r.estado_sync !== 'enviado').length

  const enviados = registros.filter((r) => r.estado_sync === 'enviado').length
  const soloTelefono = registros.filter((r) => r.estado_sync === 'local').length

  return (
    <div className="space-y-6">
      <section aria-labelledby="titulo-mis-datos" className="bloque-marca sube-suave px-6 pb-6 pt-7">
        <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
        <div className="relative">
          <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brote text-petroleo"><Icono nombre="datos" /></span>
          <h1 id="titulo-mis-datos" className="mt-4 text-display">Mis datos</h1>
          <p className="mt-2 text-marfil/85">Todo lo que Arca guarda está en este teléfono. Sin tu nombre ni tu documento.</p>

          <dl className="mt-5 grid grid-cols-3 gap-2">
            {[
              { n: registros.length, t: 'Guardados' },
              { n: pendientes, t: 'Por enviar' },
              { n: enviados, t: 'Enviados' },
            ].map((x) => (
              <div key={x.t} className="rounded-[16px] bg-marfil/[.08] px-3 py-3 ring-1 ring-marfil/10">
                <dt className="text-aux text-marfil/70">{x.t}</dt>
                <dd className="font-display text-[30px] font-extrabold leading-none">{x.n}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <PildoraEstado estado={estado} pendientes={pendientes} />
            <p className="text-aux text-marfil/75">{explicacion(estado, pendientes)}</p>
          </div>
          <button type="button" className="btn btn-primario mt-4" onClick={enviar} disabled={sinEnviar} aria-describedby={motivoDeshabilitado ? 'motivo-enviar' : undefined}>
            <Icono nombre="enviar" className="h-5 w-5" />{enviando ? 'Enviando…' : 'Enviar ahora'}
          </button>
          {motivoDeshabilitado && <p id="motivo-enviar" className="mt-2 text-aux text-marfil/65">{motivoDeshabilitado}</p>}
        </div>
      </section>
      {mensaje && <div role="status"><Aviso tipo={mensaje.tipo}><p>{mensaje.texto}</p></Aviso></div>}

      <section aria-labelledby="titulo-registros" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 id="titulo-registros" className="text-h3">Tu historial</h2>
          {soloTelefono > 0 && <p className="text-aux text-petroleo-suave">{soloTelefono} solo en el teléfono</p>}
        </div>
        {registros.length === 0 ? (
          <div className="tarjeta flex flex-col items-center p-6 text-center">
            <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-agua text-turquesa-texto"><Icono nombre="datos" className="h-8 w-8" /></span>
            <p className="mt-4 font-display text-h3">Todavía no has guardado nada</p>
            <p className="mt-1 text-petroleo-suave">Cuando guardes un resultado o un reporte, aparece aquí con su estado de envío.</p>
            <Link to="/lugar" className="btn btn-primario mt-5">Evaluar mi casa y mi barrio</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {registros.map((r) => {
              const d = describir(r)
              const e = ESTADO[r.estado_sync]
              const atencion = r.tipo === 'reporte' && r.estado_sync === 'enviado' ? estados[r.id] : undefined
              return (
                <li key={r.id} className="tarjeta flex items-start gap-4 p-4">
                  <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${d.color}`}><Icono nombre={d.icono} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-label">{d.titulo}</p>
                    <p className="text-petroleo">{d.detalle}</p>
                    <p className="text-aux text-petroleo-suave">{fechaHora(r.creado_en)}</p>
                    <span className={`pildora mt-2 ${e.clase}`}><Icono nombre={e.icono} className="h-4 w-4" />{e.t}</span>
                    {atencion && (
                      <div className="mt-2" role="status">
                        <span className={`pildora ${TEXTO_ESTADO[atencion].clase}`}>
                          <Icono nombre={atencion === 'atendido' ? 'check' : 'reportar'} className="h-4 w-4" />{TEXTO_ESTADO[atencion].t}
                        </span>
                        <p className="mt-1 text-aux text-petroleo-suave">{TEXTO_ESTADO[atencion].detalle}</p>
                      </div>
                    )}
                    {r.estado_sync === 'error' && r.error_sync && <p className="mt-1 text-aux text-urgencia">Motivo: {r.error_sync}</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-paquete" className="tarjeta p-5">
        <div className="flex items-start gap-4">
          <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-agua text-turquesa-texto"><Icono nombre="zona" /></span>
          <div className="min-w-0 flex-1">
            <h2 id="titulo-paquete" className="text-h3">{municipio ? tituloMunicipio(municipio.nombre) : 'Tu municipio'}</h2>
            {paquete ? (
              <p className="text-petroleo-suave">
                Datos para usar sin internet, descargados el {fechaLarga(paquete.generado_en)}
                {edad !== null ? (edad === 0 ? ' (hoy).' : edad === 1 ? ' (hace 1 día).' : ` (hace ${edad} días).`) : '.'}
              </p>
            ) : (
              <p className="text-petroleo-suave">Aún no hay datos de tu municipio en este teléfono. Abre la app una vez con internet para descargarlos.</p>
            )}
          </div>
        </div>
        {paquete && edad !== null && edad > 14 && (
          <div className="mt-4"><Aviso tipo="alerta"><p>Tienen más de 14 días. Abre la app con internet para actualizarlos.</p></Aviso></div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" className="btn-compacto" onClick={() => window.location.reload()}><Icono nombre="nube" className="h-5 w-5" />Actualizar</button>
          <Link to="/" className="btn-compacto" onClick={() => olvidarMunicipio()}><Icono nombre="zona" className="h-5 w-5" />Cambiar</Link>
        </div>
      </section>

      <section aria-labelledby="titulo-privacidad" className="tarjeta p-5">
        <h2 id="titulo-privacidad" className="text-h3">Tu privacidad</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 min-[380px]:grid-cols-2">
          <div>
            <p className="mb-2 flex items-center gap-2 text-label text-riesgo-bajo"><Icono nombre="check" className="h-5 w-5" />Guardamos</p>
            <ul className="space-y-1.5 text-aux">{GUARDAMOS.map((g) => <li key={g}>{g}</li>)}</ul>
          </div>
          <div>
            <p className="mb-2 flex items-center gap-2 text-label text-urgencia"><Icono nombre="no" className="h-5 w-5" />Nunca pedimos</p>
            <ul className="space-y-1.5 text-aux">{NO_GUARDAMOS.map((g) => <li key={g}>{g}</li>)}</ul>
          </div>
        </div>
        <p className="mt-4 text-aux text-petroleo-suave">Solo se envía lo que tú aceptas compartir, de forma anónima. Ley 1581 de 2012.</p>
      </section>

      <section aria-labelledby="titulo-borrar" className="rounded-[20px] border-2 border-urgencia/25 bg-urgencia-fondo/60 p-5">
        <h2 id="titulo-borrar" className="flex items-center gap-2 text-h3"><Icono nombre="basura" className="h-5 w-5 text-urgencia" />Borrar mis datos</h2>
        <p className="mt-2 text-petroleo-suave">Elimina todo lo guardado en este teléfono, por si lo compartes. Lo que ya se envió de forma anónima no se puede ligar a ti.</p>
        <button type="button" className="btn btn-destructivo mt-4" onClick={() => setConfirmar(true)}>
          <Icono nombre="basura" className="h-5 w-5" />Borrar mis datos
        </button>
      </section>

      {confirmar && (
        <HojaInferior titulo="¿Borrar todo lo guardado?" onCerrar={() => setConfirmar(false)}>
          <p>
            Se borran los registros y el municipio que elegiste en este teléfono.
            {noEnviados > 0 && ` Perderás también ${noEnviados === 1 ? '1 registro que aún no se envió' : `${noEnviados} registros que aún no se enviaron`}.`}
            {' '}No se puede deshacer.
          </p>
          <button type="button" className="btn btn-secundario" onClick={() => setConfirmar(false)}>Cancelar</button>
          <button type="button" className="btn btn-urgente" onClick={borrar}>Sí, borrar mis datos</button>
        </HojaInferior>
      )}
    </div>
  )
}
