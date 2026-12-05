import { useCallback, useEffect, useState } from 'react'
import { Aviso } from '../../components/Avisos'
import { diasDesde, fechaHora, fechaLarga } from '../../components/formato'
import { borrarMisDatos, enviarAhora, listarRegistros, type EstadoSync } from '../../services'
import { useApp } from '../../state/AppState'
import type { Registro } from '../../types'

const ESTADO: Record<EstadoSync, { t: string; c: string }> = {
  local: { t: 'Solo en tu teléfono', c: 'bg-slate-200 text-slate-900' },
  pendiente: { t: 'Pendiente de enviar', c: 'bg-amber-100 text-amber-950' },
  enviado: { t: 'Enviado', c: 'bg-emerald-100 text-emerald-950' },
  error: { t: 'No se pudo enviar', c: 'bg-red-100 text-red-950' },
}

const NIVELES: Record<string, string> = {
  bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto',
  urgencias: 'Urgencias', consulta_hoy: 'Consultar hoy', consulta_vigila: 'Consultar y vigilar',
}
const TIPOS_REPORTE: Record<string, string> = { casos_en_zona: 'Casos en la zona', criadero: 'Criadero', fumigacion_pendiente: 'Fumigación pendiente' }

function describir(r: Registro): { titulo: string; detalle: string } {
  if (r.tipo === 'evaluacion_lugar') return { titulo: 'Riesgo de mi zona', detalle: NIVELES[r.nivel] }
  if (r.tipo === 'test_sintomas') return { titulo: 'Cuestionario de síntomas', detalle: NIVELES[r.nivel] }
  return { titulo: 'Reporte', detalle: TIPOS_REPORTE[r.tipo_reporte] ?? r.tipo_reporte }
}

export default function MisDatos() {
  const { pendientes, paquete, olvidarMunicipio } = useApp()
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

  const enviar = async () => {
    setEnviando(true); setMensaje(null)
    try {
      const r = await enviarAhora()
      if (r.error_red) setMensaje({ tipo: 'alerta', texto: `No pudimos conectar con el servidor (${r.error_red}). Quedan ${r.pendientes} por enviar; se reintentará solo cuando haya internet.` })
      else if (r.rechazados > 0) setMensaje({ tipo: 'alerta', texto: `Se enviaron ${r.aceptados}. ${r.rechazados} no se pudieron enviar: míralos abajo.` })
      else setMensaje({ tipo: 'info', texto: r.aceptados ? `Se enviaron ${r.aceptados} registros. Pendientes: ${r.pendientes}.` : 'No había nada por enviar.' })
    } catch { setMensaje({ tipo: 'error', texto: 'No se pudo enviar. Se reintentará más tarde.' }) }
    finally { setEnviando(false) }
  }

  const borrar = async () => {
    await borrarMisDatos()
    olvidarMunicipio()
    setConfirmar(false)
    setMensaje({ tipo: 'info', texto: 'Borramos todo lo guardado en este teléfono.' })
  }

  const edad = diasDesde(paquete?.generado_en)

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Mis datos</h1>
      <p className="text-slate-700">Esto es lo que hay guardado en este teléfono. No tiene tu nombre ni tu documento.</p>

      <section className="tarjeta space-y-3" aria-label="Envío">
        <p className="text-xl font-bold" role="status">{pendientes} {pendientes === 1 ? 'pendiente' : 'pendientes'} por enviar</p>
        <button type="button" className="btn btn-primario" onClick={enviar} disabled={enviando || pendientes === 0}>
          {enviando ? 'Enviando…' : 'Enviar ahora'}
        </button>
        {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      </section>

      {paquete && (
        <section className="tarjeta text-sm" aria-label="Datos del municipio">
          <p>Datos del municipio descargados el <strong>{fechaLarga(paquete.generado_en)}</strong>.</p>
          {edad !== null && edad > 14 && <div className="mt-2"><Aviso tipo="alerta">Tienen más de 14 días. Abre la app con internet para actualizarlos.</Aviso></div>}
        </section>
      )}

      <section aria-label="Registros guardados">
        <h2 className="text-xl font-bold">Registros ({registros.length})</h2>
        {registros.length === 0 ? <p className="mt-2 text-slate-600">Todavía no has guardado nada.</p> : (
          <ul className="mt-2 space-y-2">
            {registros.map((r) => {
              const d = describir(r); const e = ESTADO[r.estado_sync]
              return (
                <li key={r.id} className="tarjeta flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{d.titulo}</p>
                    <p className="text-slate-700">{d.detalle}</p>
                    <p className="text-sm text-slate-600">{fechaHora(r.creado_en)}</p>
                    {r.estado_sync === 'error' && r.error_sync && <p className="text-sm text-red-900">Motivo: {r.error_sync}</p>}
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${e.c}`}>{e.t}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="tarjeta space-y-3 border-red-200" aria-label="Borrar mis datos">
        <h2 className="text-lg font-bold">Borrar mis datos</h2>
        <p className="text-sm text-slate-700">Elimina todo lo guardado en este teléfono, por si es compartido. Lo que ya se envió de forma anónima no se puede ligar a ti.</p>
        {!confirmar ? (
          <button type="button" className="btn btn-peligro" onClick={() => setConfirmar(true)}>Borrar mis datos</button>
        ) : (
          <div role="alert" className="space-y-2">
            <p className="font-semibold">¿Seguro? Se perderán también los pendientes de enviar.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn btn-suave" onClick={() => setConfirmar(false)}>Cancelar</button>
              <button type="button" className="btn btn-peligro" onClick={borrar}>Sí, borrar</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
