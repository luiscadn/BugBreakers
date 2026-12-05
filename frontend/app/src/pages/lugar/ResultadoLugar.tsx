import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { AvisosResultado, Aviso } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { diasDesde, fechaLarga } from '../../components/formato'
import Semaforo from '../../components/Semaforo'
import { guardarRegistro, registroDeLugar, type RespuestasLugar, type ResultadoLugar } from '../../services'
import { useApp } from '../../state/AppState'

export default function ResultadoLugarPantalla() {
  const { state } = useLocation() as { state: { respuestas: RespuestasLugar; resultado: ResultadoLugar } | null }
  const { municipio, celda, pendientes } = useApp()
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)

  if (!state || !municipio) return <Navigate to="/lugar" replace />
  const { respuestas, resultado } = state
  const antiguo = (diasDesde(resultado.fecha_dato) ?? 0) > 14

  const guardar = async (consentimiento: boolean) => {
    setErrorGuardar(null)
    try {
      const registro = registroDeLugar(respuestas, resultado, { cod_divipola: municipio.cod, celda_geo: celda })
      await guardarRegistro(registro, consentimiento)
      setGuardado({ consentimiento })
    } catch { setErrorGuardar('No pudimos guardar el resultado. Intenta de nuevo.') }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Riesgo de brote en tu zona</h1>
      <Semaforo nivel={resultado.nivel} />

      <section className="tarjeta space-y-2" aria-label="Qué significa">
        <p className="text-lg"><strong>{resultado.frecuencia.texto}</strong>.</p>
        <p className="text-sm text-slate-600">Dato del paquete del municipio del {fechaLarga(resultado.fecha_dato)}.</p>
        {antiguo && <Aviso tipo="alerta">Este dato tiene más de 14 días. Abre la app con internet para actualizarlo.</Aviso>}
        {resultado.explicacion_ajustes.length > 0 && (
          <div className="space-y-1 border-t border-slate-200 pt-2">
            <p className="text-sm font-semibold">Ajustes por reglas (no es inteligencia artificial)</p>
            {resultado.explicacion_ajustes.map((t) => <p key={t} className="text-sm text-slate-700">• {t}</p>)}
          </div>
        )}
      </section>

      {resultado.factores.length > 0 && (
        <section className="tarjeta" aria-label="Factores que más pesaron">
          <h2 className="text-lg font-bold">Lo que más pesó</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">{resultado.factores.slice(0, 3).map((f) => <li key={f.variable}>{f.texto}</li>)}</ol>
          <p className="mt-2 text-xs text-slate-600">Son asociaciones, no causas.</p>
        </section>
      )}

      <section aria-label="Precauciones">
        <h2 className="text-xl font-bold">Qué puedes hacer</h2>
        <ul className="mt-2 space-y-2">
          {resultado.precauciones.map((p) => (
            <li key={p.id} className="tarjeta flex gap-3"><span aria-hidden="true" className="font-bold text-emerald-700">✓</span><span>{p.texto}</span></li>
          ))}
        </ul>
      </section>

      <AvisosResultado incluir={['estimacion', 'noDiagnostico', 'noIbuprofeno']} extra={resultado.mensajes} />
      {errorGuardar && <Aviso tipo="error">{errorGuardar}</Aviso>}
      <Consentimiento etiquetaBoton="Guardar resultado" guardado={guardado} pendientes={pendientes} onGuardar={guardar} />

      <div className="grid gap-3">
        <Link to="/sintomas" className="btn btn-primario">Tengo síntomas</Link>
        <Link to="/reportar" className="btn btn-secundario">Reportar algo en mi zona</Link>
        <Link to="/mapa" className="btn btn-secundario">Ver mapa del departamento</Link>
      </div>
    </div>
  )
}
