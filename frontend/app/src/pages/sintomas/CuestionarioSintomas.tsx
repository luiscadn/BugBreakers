import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Aviso } from '../../components/Avisos'
import { aRespuestasSintomas, PREFIJO_ALARMA, preguntarEmbarazo } from '../../components/cuestionarios'
import Flujo, { type Pregunta, type Valores } from '../../components/Flujo'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { evaluarSintomas, preguntasSignosAlarma, preguntasSintomas } from '../../services'

const SNS = [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }, { valor: 'no_se', etiqueta: 'No sé' }]

/** Signos de alarma primero (un "sí" o "no sé" va directo a urgencias), luego síntomas, días, edad, sexo y embarazo. */
function armarPreguntas(): Pregunta[] {
  return [
    ...preguntasSignosAlarma().map((a): Pregunta => ({
      tipo: 'opciones', id: PREFIJO_ALARMA + a.id, titulo: a.pregunta, ayuda: a.ayuda || 'Signo de alarma', opciones: SNS,
      corta: (v) => v !== 'no',
    })),
    ...preguntasSintomas().map((s): Pregunta => ({
      tipo: 'opciones', id: s.id, titulo: s.pregunta, ayuda: s.ayuda || undefined, opciones: SNS,
    })),
    { tipo: 'numero', id: 'dias_enfermedad', titulo: '¿Hace cuántos días empezaron los síntomas?', ayuda: '0 = empezaron hoy.', min: 0, max: 30, unidad: 'días', permitirNoSe: true, inicial: 1 },
    { tipo: 'edad', id: 'edad', titulo: '¿Qué edad tiene la persona?', ayuda: 'La edad no sale de tu teléfono; solo se envía un rango.' },
    { tipo: 'opciones', id: 'sexo', titulo: '¿Cuál es el sexo de la persona?', opciones: [
      { valor: 'f', etiqueta: 'Mujer' }, { valor: 'm', etiqueta: 'Hombre' }, { valor: 'no_se', etiqueta: 'Prefiero no decirlo' }] },
    { tipo: 'opciones', id: 'embarazo', titulo: '¿Está en embarazo?', opciones: SNS, mostrarSi: preguntarEmbarazo },
  ]
}

export default function CuestionarioSintomas() {
  const nav = useNavigate()
  const preguntas = useMemo(armarPreguntas, [])
  const [error, setError] = useState<string | null>(null)

  const terminar = async (v: Valores) => {
    try {
      const respuestas = aRespuestasSintomas(v, preguntasSignosAlarma().map((a) => a.id), preguntasSintomas().map((s) => s.id))
      nav('/sintomas/resultado', { state: { respuestas, resultado: await evaluarSintomas(respuestas) }, replace: true })
    } catch { setError('No pudimos revisar tus respuestas. Intenta de nuevo.') }
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Aviso tipo="error">{error}</Aviso>
        <Link to="/sintomas" className="btn btn-primario">Volver a empezar</Link>
        <p className="text-center text-sm text-slate-600">Si te sientes muy mal, llama al <a href="tel:123" className="font-bold underline">123</a>.</p>
      </div>
    )
  }
  return (
    <RequiereMunicipio>
      <Flujo nombre="Cuestionario de síntomas" preguntas={preguntas} onCancelar={() => nav('/sintomas')} onTerminar={terminar} />
    </RequiereMunicipio>
  )
}
