import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Aviso, AvisosResultado } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { clasificarMensajes } from '../../components/mensajes'
import {
  guardarRegistro, mensajes, registroDeSintomas,
  type NivelSintomas, type RespuestasSintomas, type ResultadoSintomas,
} from '../../services'
import { useApp } from '../../state/AppState'

const NIVEL: Record<NivelSintomas, { forma: string; titulo: string; clase: string }> = {
  urgencias: { forma: '■', titulo: 'Urgencias', clase: 'border-red-700 bg-red-50 text-red-950' },
  consulta_hoy: { forma: '▲', titulo: 'Consulta hoy', clase: 'border-amber-600 bg-amber-50 text-amber-950' },
  consulta_vigila: { forma: '●', titulo: 'Consulta y vigila', clase: 'border-emerald-700 bg-emerald-50 text-emerald-950' },
}

export default function ResultadoSintomasPantalla() {
  const { state } = useLocation() as { state: { respuestas: RespuestasSintomas; resultado: ResultadoSintomas } | null }
  const { municipio, celda, pendientes } = useApp()
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)
  if (!state || !municipio) return <Navigate to="/sintomas" replace />

  const { respuestas, resultado } = state
  const n = NIVEL[resultado.nivel]
  const urgente = resultado.nivel === 'urgencias'
  const M = mensajes()
  const { titular, ajustes, prueba, avisos } = clasificarMensajes(resultado.mensajes, M)

  const guardar = async (consentimiento: boolean) => {
    setErrorGuardar(null)
    try {
      const registro = registroDeSintomas(respuestas, resultado, { cod_divipola: municipio.cod, celda_geo: celda })
      await guardarRegistro(registro, consentimiento)
      setGuardado({ consentimiento })
    } catch { setErrorGuardar('No pudimos guardar el resultado. Intenta de nuevo.') }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Tu resultado</h1>

      <div role="status" className={`rounded-2xl border-2 p-4 ${n.clase}`}>
        <p className="flex items-center gap-3 text-2xl font-extrabold"><span aria-hidden="true" className="text-3xl leading-none">{n.forma}</span>{n.titulo}</p>
        <p className="mt-2 text-lg font-semibold">{titular}</p>
        {ajustes.map((m) => <p key={m} className="mt-1">{m}</p>)}
      </div>

      {prueba && !urgente && (
        <section className="tarjeta border-marca-600 bg-marca-50" aria-label="Recomendación de prueba">
          <h2 className="text-lg font-bold">{M.recomienda_prueba}</h2>
          <p className="mt-1">En un centro de salud pueden hacerte la prueba y confirmar.</p>
        </section>
      )}

      {urgente ? (
        <div className="grid gap-3">
          <a href="tel:123" className="btn btn-peligro">Llamar al 123</a>
          <Link to="/centros" className="btn btn-primario">Ver centros de salud cercanos</Link>
        </div>
      ) : (
        <Link to="/centros" className="btn btn-primario">Ver centros de salud cercanos</Link>
      )}

      <AvisosResultado incluir={['noDiagnostico', 'noIbuprofeno']} extra={avisos} />
      {errorGuardar && <Aviso tipo="error">{errorGuardar}</Aviso>}
      <Consentimiento etiquetaBoton="Guardar resultado" guardado={guardado} pendientes={pendientes} onGuardar={guardar} />
      <Link to="/" className="btn btn-suave">Volver al inicio</Link>
    </div>
  )
}
