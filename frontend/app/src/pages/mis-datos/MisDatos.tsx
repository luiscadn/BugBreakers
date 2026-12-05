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

function describir(r: Registro): { titulo: string; detalle: string } {
  if (r.tipo === 'evaluacion_lugar') return { titulo: 'Riesgo de mi zona', detalle: NIVELES[r.nivel] }
  if (r.tipo === 'test_sintomas') return { titulo: 'Cuestionario de síntomas', detalle: NIVELES[r.nivel] }
  return { titulo: 'Reporte', detalle: TIPOS_REPORTE[r.tipo_reporte] ?? r.tipo_reporte }
}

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
  const { pendientes, paquete, olvidarMunicipio, enviando: enviandoAuto, errorEnvio } = useApp()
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
    olvidarMunicipio()
    setConfirmar(false)
    setMensaje({ tipo: 'info', texto: 'Borramos todo lo guardado en este teléfono.' })
  }

  const edad = diasDesde(paquete?.generado_en)
  const noEnviados = registros.filter((r) => r.estado_sync !== 'enviado').length

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1>Mis datos</h1>
        <p className="text-petroleo-suave">Esto es lo que hay guardado en este teléfono. No tiene tu nombre ni tu documento.</p>
      </header>

      <section aria-labelledby="titulo-envio" className="space-y-4">
        <h2 id="titulo-envio" className="text-h3">Estado del envío</h2>
        <div className="space-y-2">
          <PildoraEstado estado={estado} pendientes={pendientes} />
          <p>{explicacion(estado, pendientes)}</p>
        </div>
        <button type="button" className="btn btn-primario" onClick={enviar} disabled={sinEnviar} aria-describedby={motivoDeshabilitado ? 'motivo-enviar' : undefined}>
          <Icono nombre="enviar" className="h-5 w-5" />{enviando ? 'Enviando…' : 'Enviar ahora'}
        </button>
        {motivoDeshabilitado && <p id="motivo-enviar" className="text-aux text-petroleo-suave">{motivoDeshabilitado}</p>}
        {mensaje && <div role="status"><Aviso tipo={mensaje.tipo}><p>{mensaje.texto}</p></Aviso></div>}
      </section>

      <section aria-labelledby="titulo-registros" className="space-y-2">
        <h2 id="titulo-registros" className="text-h3">Registros guardados ({registros.length})</h2>
        {registros.length === 0 ? (
          <EstadoVacio titulo="Todavía no has guardado nada" icono="datos"
            accion={<Link to="/lugar" className="btn btn-secundario">Evaluar mi entorno</Link>}>
            <p>Cuando guardes un resultado o un reporte, aparece aquí con su estado de envío.</p>
          </EstadoVacio>
        ) : (
          <ul>
            {registros.map((r) => {
              const d = describir(r)
              const e = ESTADO[r.estado_sync]
              return (
                <li key={r.id} className="fila-lista">
                  <p className="text-label">{d.titulo}</p>
                  <p>{d.detalle}</p>
                  <p className="text-aux text-petroleo-suave">{fechaHora(r.creado_en)}</p>
                  <span className={`pildora mt-2 ${e.clase}`}><Icono nombre={e.icono} className="h-4 w-4" />{e.t}</span>
                  {r.estado_sync === 'error' && r.error_sync && <p className="mt-1 text-aux text-urgencia">Motivo: {r.error_sync}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-paquete" className="space-y-2">
        <h2 id="titulo-paquete" className="text-h3">Datos de tu municipio</h2>
        {paquete ? (
          <>
            <p>
              Descargados el {fechaLarga(paquete.generado_en)}
              {edad !== null ? (edad === 0 ? ', hoy.' : edad === 1 ? ', hace 1 día.' : `, hace ${edad} días.`) : '.'}
            </p>
            {edad !== null && edad > 14 && (
              <Aviso tipo="alerta"><p>Tienen más de 14 días. Abre la app con internet para actualizarlos.</p></Aviso>
            )}
          </>
        ) : (
          <EstadoVacio titulo="Aún no hay datos de tu municipio en este teléfono" icono="nube"
            accion={<button type="button" className="btn btn-secundario" onClick={() => window.location.reload()}>Reintentar</button>}>
            <p>Abre la app una vez con internet para descargarlos y poder usarla sin conexión.</p>
          </EstadoVacio>
        )}
      </section>

      <section aria-labelledby="titulo-borrar" className="space-y-3 border-t border-petroleo/10 pt-8">
        <h2 id="titulo-borrar" className="text-h3">Borrar mis datos</h2>
        <p className="text-petroleo-suave">Elimina todo lo guardado en este teléfono, por si lo compartes. Lo que ya se envió de forma anónima no se puede ligar a ti.</p>
        <button type="button" className="btn btn-destructivo" onClick={() => setConfirmar(true)}>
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
