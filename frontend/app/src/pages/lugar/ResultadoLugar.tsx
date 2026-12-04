import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { AvisosResultado, Aviso } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { diasDesde, fechaLarga } from '../../components/formato'
import Semaforo from '../../components/Semaforo'
import { guardarRegistro } from '../../services'
import { useApp } from '../../state/AppState'
import type { RespuestasLugar, ResultadoLugar } from '../../types'

const AJUSTES: Record<string, string> = {
  entorno_3_factores: 'Subimos un nivel porque en tu entorno hay 3 o más lugares donde puede juntarse agua.',
  casos_cerca: 'Subimos un nivel porque conoces casos de dengue cerca de ti.',
}

export default function ResultadoLugarPantalla() {
  const { state } = useLocation() as { state: { respuestas: RespuestasLugar; resultado: ResultadoLugar } | null }
  const { municipio, celda, pendientes } = useApp()
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)

  if (!state || !municipio || !celda) return <Navigate to="/lugar" replace />
  const { respuestas: r, resultado } = state
  const antiguo = (diasDesde(resultado.fecha_dato) ?? 0) > 14

  const guardar = async (consentimiento: boolean) => {
    await guardarRegistro(
      { tipo: 'evaluacion_lugar', respuestas: r, probabilidad: resultado.probabilidad, nivel: resultado.nivel,
        version_modelo: resultado.version_modelo, version_reglas: resultado.version_reglas },
      { cod_divipola: municipio.cod, celda_geo: celda, consentimiento },
    )
    setGuardado({ consentimiento })
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Riesgo de brote en tu zona</h1>
      <Semaforo nivel={resultado.nivel} />

      <section className="tarjeta space-y-2" aria-label="Qué significa">
        <p className="text-lg"><strong>{resultado.frecuencia}</strong> semanas parecidas a esta terminaron en brote en las siguientes 2 a 4 semanas.</p>
        <p className="text-sm text-slate-600">
          {resultado.fecha_dato ? `Riesgo calculado el ${fechaLarga(resultado.fecha_dato)}.` : 'Aún no hay una predicción para tu municipio: este resultado usa solo tus respuestas.'}
        </p>
        {antiguo && <Aviso tipo="alerta">Este dato tiene más de 14 días. Abre la app con internet para actualizarlo.</Aviso>}
        {resultado.ajustes_reglas.map((a) => AJUSTES[a] && <p key={a} className="text-sm text-slate-700">• {AJUSTES[a]}</p>)}
      </section>

      {resultado.factores.length > 0 && (
        <section className="tarjeta" aria-label="Factores que más pesaron">
          <h2 className="text-lg font-bold">Lo que más pesó</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">{resultado.factores.map((f) => <li key={f.variable}>{f.texto}</li>)}</ol>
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

      <AvisosResultado incluir={['estimacion', 'noDiagnostico', 'noIbuprofeno']} />
      <Consentimiento etiquetaBoton="Guardar resultado" guardado={guardado} pendientes={pendientes} onGuardar={guardar} />

      <div className="grid gap-3">
        <Link to="/sintomas" className="btn btn-primario">Tengo síntomas</Link>
        <Link to="/reportar" className="btn btn-secundario">Reportar algo en mi zona</Link>
        <Link to="/mapa" className="btn btn-secundario">Ver mapa del departamento</Link>
      </div>
    </div>
  )
}
