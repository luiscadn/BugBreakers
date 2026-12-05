import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Aviso, AvisosResultado } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { Icono } from '../../components/Iconos'
import { clasificarMensajes } from '../../components/mensajes'
import BloqueUrgencia from '../../components/Urgencia'
import {
  guardarRegistro, mensajes, registroDeSintomas,
  type NivelSintomas, type RespuestasSintomas, type ResultadoSintomas,
} from '../../services'
import { useApp } from '../../state/AppState'

const TITULO: Record<Exclude<NivelSintomas, 'urgencias'>, string> = {
  consulta_hoy: 'Consulta hoy',
  consulta_vigila: 'Consulta y vigila',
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
          {ajustes.map((m) => <p key={m}>{m}</p>)}
        </BloqueUrgencia>
        <Link to="/centros" className="btn btn-primario">Ver centros de salud</Link>
        {cierre}
      </div>
    )
  }

  return (
    <div className="space-y-8 pt-2">
      <section aria-live="polite" className="space-y-3">
        <h1 className="flex items-center gap-3"><Icono nombre="info" className="h-8 w-8 shrink-0 text-turquesa-texto" />{TITULO[resultado.nivel]}</h1>
        <p className="font-display text-h3">{titular}</p>
        {ajustes.map((m) => <p key={m}>{m}</p>)}
      </section>

      {prueba && (
        <section className="contenedor-info" aria-label="Recomendación de prueba">
          <h2 className="text-h3">{M.recomienda_prueba}</h2>
          <p className="mt-2">En un centro de salud pueden hacerte la prueba y confirmar.</p>
        </section>
      )}

      <Link to="/centros" className="btn btn-primario">Ver centros de salud cercanos</Link>
      {cierre}
    </div>
  )
}
