import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { AvisosResultado } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { rangoEdad } from '../../components/formato'
import { guardarRegistro } from '../../services'
import { useApp } from '../../state/AppState'
import type { NivelSintomas, RespuestasSintomas, ResultadoSintomas } from '../../types'

const NIVEL: Record<NivelSintomas, { forma: string; titulo: string; clase: string }> = {
  urgencias: { forma: '■', titulo: 'Ve a urgencias ahora', clase: 'border-red-700 bg-red-50 text-red-950' },
  consulta_hoy: { forma: '▲', titulo: 'Consulta hoy en un centro de salud', clase: 'border-amber-600 bg-amber-50 text-amber-950' },
  consulta_vigila: { forma: '●', titulo: 'Consulta y vigila los signos de alarma', clase: 'border-emerald-700 bg-emerald-50 text-emerald-950' },
}

const AJUSTE: Record<string, string> = {
  embarazo: 'Por el embarazo, recomendamos que consultes hoy aunque los síntomas parezcan leves.',
  menor_1: 'En menores de 1 año recomendamos consultar hoy aunque los síntomas parezcan leves.',
  mayor_65: 'En mayores de 65 años recomendamos consultar hoy aunque los síntomas parezcan leves.',
}

export default function ResultadoSintomasPantalla() {
  const { state } = useLocation() as { state: { respuestas: RespuestasSintomas; resultado: ResultadoSintomas } | null }
  const { municipio, celda, pendientes } = useApp()
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)
  if (!state || !municipio || !celda) return <Navigate to="/sintomas" replace />

  const { respuestas: r, resultado } = state
  const n = NIVEL[resultado.nivel]
  const urgente = resultado.nivel === 'urgencias'
  // El titular ya sale en grande; del primer mensaje solo se muestra lo que agrega (sin repetirlo).
  const [primero = '', ...resto] = resultado.mensajes
  const titular = primero.toLowerCase().startsWith(n.titulo.toLowerCase())
    ? primero.slice(n.titulo.length).replace(/^[.\s]+/, '')
    : primero

  const guardar = async (consentimiento: boolean) => {
    const sintomas: Record<string, string> = {}
    for (const [k, v] of Object.entries({ ...r.alarma, ...r.sintomas })) if (v) sintomas[k] = v
    await guardarRegistro(
      {
        tipo: 'test_sintomas', rango_edad: rangoEdad(r.edad), sintomas: sintomas as never, dias_enfermedad: r.dias_enfermedad,
        signo_alarma: urgente, recomienda_prueba: resultado.recomienda_prueba, nivel: resultado.nivel,
        probabilidad: resultado.probabilidad, version_modelo: resultado.version_modelo, version_reglas: resultado.version_reglas,
      },
      { cod_divipola: municipio.cod, celda_geo: celda, consentimiento },
    )
    setGuardado({ consentimiento })
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Tu resultado</h1>

      <div role="status" className={`rounded-2xl border-2 p-4 ${n.clase}`}>
        <p className="flex items-center gap-3 text-2xl font-extrabold"><span aria-hidden="true" className="text-3xl leading-none">{n.forma}</span>{n.titulo}</p>
        {titular && <p className="mt-2 text-lg font-semibold">{titular}</p>}
        {resto.map((m) => <p key={m} className="mt-1">{m}</p>)}
        {resultado.ajuste_regla && <p className="mt-2 text-sm">{AJUSTE[resultado.ajuste_regla]}</p>}
      </div>

      {resultado.recomienda_prueba && !urgente && (
        <section className="tarjeta border-marca-600 bg-marca-50" aria-label="Recomendación de prueba">
          <h2 className="text-lg font-bold">Te recomendamos hacerte la prueba de dengue</h2>
          <p className="mt-1">Tienes fiebre y varios síntomas típicos. En un centro de salud pueden hacerte la prueba y confirmar.</p>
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

      <AvisosResultado incluir={['noDiagnostico', 'noIbuprofeno']} />
      <Consentimiento etiquetaBoton="Guardar resultado" guardado={guardado} pendientes={pendientes} onGuardar={guardar} />
      <Link to="/" className="btn btn-suave">Volver al inicio</Link>
    </div>
  )
}
