import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { titulo } from '../../api/municipios'
import { Aviso, AvisosResultado } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { diasDesde, fechaLarga } from '../../components/formato'
import { Icono } from '../../components/Iconos'
import RiskRings from '../../components/RiskRings'
import { infoNivel } from '../../components/riesgo'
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
  // Sin modelo o sin paquete la lógica puede devolver una probabilidad que no es un número.
  const sinDatos = typeof resultado.probabilidad !== 'number' || !Number.isFinite(resultado.probabilidad)
  const info = infoNivel(sinDatos ? 'sin_datos' : resultado.nivel)

  const guardar = async (consentimiento: boolean) => {
    setErrorGuardar(null)
    try {
      const registro = registroDeLugar(respuestas, resultado, { cod_divipola: municipio.cod, celda_geo: celda })
      await guardarRegistro(registro, consentimiento)
      setGuardado({ consentimiento })
    } catch { setErrorGuardar('No pudimos guardar el resultado. Intenta de nuevo.') }
  }

  if (sinDatos) {
    return (
      <div className="space-y-8 pt-4">
        <div className="flex flex-col items-center gap-4">
          <RiskRings nivel="sin_datos" tamano="lg" />
          <h1 className={`text-center ${info.claseTexto}`}>Aún no podemos estimar el riesgo</h1>
        </div>
        <p className="contenedor-info">
          No hay datos suficientes de {titulo(municipio.nombre)} en este teléfono para calcular el riesgo.
          Abre la app una vez con internet para descargarlos y vuelve a responder.
        </p>
        <div className="space-y-3">
          <Link to="/lugar" className="btn btn-primario">Volver a intentar</Link>
          <Link to="/" className="btn btn-secundario">Volver al inicio</Link>
        </div>
      </div>
    )
  }

  const [primera, ...otras] = resultado.precauciones

  return (
    <div className="space-y-8 pt-2">
      <section aria-live="polite" className="flex flex-col items-center gap-4 text-center">
        <RiskRings nivel={resultado.nivel} tamano="lg" animar />
        <h1 className={info.claseTexto}><span aria-hidden="true" className="mr-2">{info.simbolo}</span>{info.etiqueta}</h1>
      </section>

      <section aria-label="Qué significa" className="space-y-2">
        <p className="font-display text-h2">{resultado.frecuencia.texto}.</p>
        <p className="text-aux text-petroleo-suave">Dato del {fechaLarga(resultado.fecha_dato)}</p>
        {antiguo && <Aviso tipo="alerta">Este dato tiene más de 14 días. Abre la app con internet para actualizarlo.</Aviso>}
      </section>

      {resultado.factores.length > 0 && (
        <section aria-labelledby="por-que" className="space-y-2">
          <h2 id="por-que" className="text-h3">Por qué</h2>
          <ul className="space-y-2">
            {resultado.factores.slice(0, 3).map((f) => (
              <li key={f.variable} className="flex gap-3"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-petroleo" />{f.texto}</li>
            ))}
          </ul>
          <p className="text-aux text-petroleo-suave">Son asociaciones, no causas.</p>
        </section>
      )}

      {resultado.explicacion_ajustes.length > 0 && (
        <section aria-labelledby="ajustes" className="space-y-2">
          <h2 id="ajustes" className="text-h3">Ajustes por reglas (no es inteligencia artificial)</h2>
          <ul className="space-y-2">
            {resultado.explicacion_ajustes.map((t) => (
              <li key={t} className="flex gap-3"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-petroleo" />{t}</li>
            ))}
          </ul>
        </section>
      )}

      {primera && (
        <section aria-labelledby="que-hacer" className="space-y-3">
          <h2 id="que-hacer" className="text-h2">Qué hacer ahora</h2>
          <p className="flex gap-3 rounded-contenedor bg-brote/40 p-4 font-bold">
            <Icono nombre="check" className="mt-0.5 h-6 w-6 shrink-0" />{primera.texto}
          </p>
          <ul>
            {otras.map((p) => (
              <li key={p.id} className="flex gap-3 border-b border-petroleo/10 py-3 last:border-b-0">
                <Icono nombre="check" className="mt-0.5 h-5 w-5 shrink-0 text-riesgo-bajo" />{p.texto}
              </li>
            ))}
          </ul>
        </section>
      )}

      <AvisosResultado incluir={['estimacion', 'noDiagnostico', 'noIbuprofeno']} extra={resultado.mensajes} />

      <section aria-label="Guardar" className="space-y-3">
        {errorGuardar && <Aviso tipo="error">{errorGuardar}</Aviso>}
        <Consentimiento etiquetaBoton="Guardar resultado" variante="secundario" guardado={guardado} pendientes={pendientes} onGuardar={guardar} />
      </section>

      <nav aria-label="Qué sigue" className="space-y-3">
        <Link to="/sintomas" className="btn btn-primario">Tengo síntomas</Link>
        <Link to="/reportar" className="btn btn-secundario">Reportar algo en mi zona</Link>
        <Link to="/mapa" className="btn btn-secundario">Ver mapa del departamento</Link>
      </nav>
    </div>
  )
}
