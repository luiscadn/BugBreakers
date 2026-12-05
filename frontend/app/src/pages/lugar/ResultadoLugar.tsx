import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { titulo } from '../../api/municipios'
import { Aviso, AvisosResultado } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import Factores from '../../components/Factores'
import { AnillosOscuro, NivelOscuro, PuntosFrecuencia } from '../../components/NivelVisual'
import Ondas from '../../components/Ondas'
import BotonEscuchar, { armarLectura } from '../../components/Voz'
import { diasDesde, fechaLarga } from '../../components/formato'
import { Icono } from '../../components/Iconos'
import RiskRings from '../../components/RiskRings'
import { infoNivel } from '../../components/riesgo'
import { ACCIONES_RONDA, guardarRegistro, registroDeLugar, type RespuestasLugar, type ResultadoLugar } from '../../services'
import { useApp } from '../../state/AppState'
import { actualizarDesdeResultado } from '../../state/ronda'

export default function ResultadoLugarPantalla() {
  const { state } = useLocation() as { state: { respuestas: RespuestasLugar; resultado: ResultadoLugar } | null }
  const { municipio, celda, pendientes } = useApp()
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null)

  // La ronda semanal se arma sola con este resultado (sin otra tarjeta que sature la pantalla).
  const hecho = useRef(false)
  useEffect(() => {
    if (hecho.current || !state || !municipio) return
    hecho.current = true
    if (state.resultado.precauciones.some((p) => p.id in ACCIONES_RONDA)) actualizarDesdeResultado(state.resultado.precauciones, municipio.cod)
  }, [state, municipio])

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
  const lectura = armarLectura([
    `${info.etiqueta} de dengue en ${titulo(municipio.nombre)} para las próximas 2 a 4 semanas`,
    `${resultado.frecuencia.texto}`,
    resultado.factores.length > 0 && `Por qué: ${resultado.factores.map((f) => f.texto).join('. ')}`,
    ...resultado.explicacion_ajustes,
    precauciones.length > 0 && `Qué hacer esta semana: ${precauciones.slice(0, 4).map((p, n) => `${n + 1}, ${p.texto}`).join(' ')}`,
    ...resultado.mensajes,
  ])

  return (
    <div className="space-y-8 pt-2">
      <section aria-live="polite" className="bloque-marca px-6 pb-7 pt-7">
        <Ondas className="absolute -right-32 -top-24 h-96 w-96" />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <p className="pt-2 text-aux font-bold text-brote">{titulo(municipio.nombre)}, próximas 2 a 4 semanas</p>
            <BotonEscuchar texto={lectura} auto oscuro />
          </div>
          <div className="mt-5 flex items-center gap-5">
            <AnillosOscuro nivel={resultado.nivel} tamano="md" animar />
            <div className="space-y-1">
              <h1 className="sr-only">{info.etiqueta}</h1>
              <NivelOscuro nivel={resultado.nivel} grande />
              <p className="text-aux text-marfil/65">Dato del {fechaLarga(resultado.fecha_dato)}</p>
            </div>
          </div>

          <div className="mt-6 rounded-[20px] bg-black/[.14] p-5 ring-1 ring-marfil/[.08]">
            <p className="font-display text-[44px] font-extrabold leading-none tracking-[-0.02em]">
              {resultado.frecuencia.brotes}<span className="text-h2 text-marfil/60"> de {resultado.frecuencia.de_cada}</span>
            </p>
            <p className="mt-2 text-marfil/85">{resultado.frecuencia.texto}.</p>
            <div className="mt-4"><PuntosFrecuencia llenos={resultado.frecuencia.brotes} nivel={resultado.nivel} /></div>
          </div>
          {antiguo && <div className="mt-4 text-petroleo"><Aviso tipo="alerta">Este dato tiene más de 14 días. Abre la app con internet para actualizarlo.</Aviso></div>}
        </div>
      </section>

      {resultado.factores.length > 0 && (
        <section aria-labelledby="por-que" className="tarjeta space-y-4 p-5">
          <h2 id="por-que" className="text-h3">Por qué</h2>
          <Factores factores={resultado.factores} />
          <p className="text-aux text-petroleo-suave">Son asociaciones, no causas.</p>
        </section>
      )}

      {resultado.explicacion_ajustes.length > 0 && (
        <section aria-labelledby="ajustes" className="tarjeta space-y-3 p-5">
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
          <p className="text-aux text-petroleo-suave">
            En orden de importancia.
            {precauciones.some((p) => p.id in ACCIONES_RONDA) && <> Quedó guardado como <Link to="/ronda" className="font-bold text-turquesa-texto underline underline-offset-2">tu ronda semanal</Link>: la ves arriba, junto al logo.</>}
          </p>
          <ol className="space-y-3">
            {precauciones.map((p, n) => (
              <li key={p.id} className={`sube-suave flex items-start gap-4 rounded-[20px] p-4 ${n === 0 ? 'bg-brote font-bold shadow-tarjeta' : 'tarjeta'}`} style={{ animationDelay: `${n * 50}ms` }}>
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
