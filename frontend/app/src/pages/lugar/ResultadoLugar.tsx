import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { titulo } from '../../api/municipios'
import { Aviso, AvisosResultado } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import Factores from '../../components/Factores'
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

  const precauciones = resultado.precauciones

  return (
    <div className="space-y-8 pt-2">
      <section aria-live="polite" className={`rounded-contenedor px-5 pb-6 pt-7 text-center ${info.claseFondo}`}>
        <p className="text-aux font-bold text-petroleo">{titulo(municipio.nombre)}, próximas 2 a 4 semanas</p>
        <div className="mt-4 flex justify-center"><RiskRings nivel={resultado.nivel} tamano="lg" animar /></div>
        <h1 className={`mt-4 ${info.claseTexto}`}><span aria-hidden="true" className="mr-2">{info.simbolo}</span>{info.etiqueta}</h1>
        <p className="mx-auto mt-2 max-w-[22rem] font-display text-h3 text-petroleo">{resultado.frecuencia.texto}.</p>
        <p className="mt-2 text-aux text-petroleo-suave">Dato del {fechaLarga(resultado.fecha_dato)}</p>
        {antiguo && <div className="mt-4 text-left"><Aviso tipo="alerta">Este dato tiene más de 14 días. Abre la app con internet para actualizarlo.</Aviso></div>}
      </section>

      {resultado.factores.length > 0 && (
        <section aria-labelledby="por-que" className="space-y-3">
          <h2 id="por-que" className="text-h3">Por qué</h2>
          <Factores factores={resultado.factores} />
          <p className="text-aux text-petroleo-suave">Son asociaciones, no causas.</p>
        </section>
      )}

      {resultado.explicacion_ajustes.length > 0 && (
        <section aria-labelledby="ajustes" className="space-y-3 rounded-contenedor border-2 border-petroleo/[.14] bg-blanco p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="ajustes" className="text-h3">Lo que sumaron tus respuestas</h2>
            <span className="pildora pildora-agua">Regla, no IA</span>
          </div>
          <ul className="space-y-2">
            {resultado.explicacion_ajustes.map((t) => (
              <li key={t} className="flex gap-3"><Icono nombre="mas" className="mt-1 h-5 w-5 shrink-0 text-riesgo-alto" />{t}</li>
            ))}
          </ul>
        </section>
      )}

      {precauciones.length > 0 && (
        <section aria-labelledby="que-hacer" className="space-y-3">
          <h2 id="que-hacer" className="text-h2">Qué hacer esta semana</h2>
          <p className="text-aux text-petroleo-suave">En orden de importancia para tu casa.</p>
          <ol className="space-y-3">
            {precauciones.map((p, n) => (
              <li key={p.id} className={`flex items-start gap-4 rounded-contenedor p-4 ${n === 0 ? 'bg-brote/50 font-bold' : 'bg-blanco'}`}>
                <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-label ${n === 0 ? 'bg-petroleo text-blanco' : 'bg-agua text-petroleo'}`}>{n + 1}</span>
                <span className="pt-0.5">{p.texto}</span>
              </li>
            ))}
          </ol>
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
