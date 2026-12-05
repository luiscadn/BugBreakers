import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Aviso } from '../../components/Avisos'
import { aRespuestasSintomas, PREFIJO_ALARMA, preguntarEmbarazo } from '../../components/cuestionarios'
import Flujo, { type Pregunta, type Valores } from '../../components/Flujo'
import type { NombreIlustracion } from '../../components/Ilustraciones'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { evaluarSintomas, preguntasSignosAlarma, preguntasSintomas } from '../../services'

const SNS = [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }, { valor: 'no_se', etiqueta: 'No sé' }]

/** Signos de alarma primero (un "sí" o "no sé" va directo a urgencias), luego síntomas, días, edad, sexo y embarazo. */
function armarPreguntas(): Pregunta[] {
  return [
    ...preguntasSignosAlarma().map((a): Pregunta => ({
      tipo: 'opciones', id: PREFIJO_ALARMA + a.id, titulo: a.pregunta, ayuda: a.ayuda || undefined, opciones: SNS, marca: 'alarma',
      corta: (v) => v !== 'no', ilustracion: a.id as NombreIlustracion,
    })),
    ...preguntasSintomas().map((s): Pregunta => ({
      tipo: 'opciones', id: s.id, titulo: s.pregunta, ayuda: s.ayuda || undefined, opciones: SNS,
      seccion: 'Tus síntomas', icono: s.id === 'fiebre' ? 'termometro' : 'sintomas', ilustracion: s.id as NombreIlustracion,
    })),
    { tipo: 'numero', id: 'dias_enfermedad', titulo: '¿Hace cuántos días empezaron los síntomas?', ayuda: '0 = empezaron hoy.', seccion: 'Tus síntomas', icono: 'historial', min: 0, max: 30, unidad: 'días', permitirNoSe: true, inicial: 1 },
    { tipo: 'edad', id: 'edad', titulo: '¿Qué edad tiene la persona?', seccion: 'Sobre la persona', icono: 'personas', ayuda: 'La edad no sale de tu teléfono; solo se envía un rango.' },
    { tipo: 'opciones', id: 'sexo', titulo: '¿Cuál es el sexo de la persona?', seccion: 'Sobre la persona', icono: 'personas', opciones: [
      { valor: 'f', etiqueta: 'Mujer' }, { valor: 'm', etiqueta: 'Hombre' }, { valor: 'no_se', etiqueta: 'Prefiero no decirlo' }] },
    { tipo: 'opciones', id: 'embarazo', titulo: '¿Está en embarazo?', seccion: 'Sobre la persona', icono: 'personas', opciones: SNS, mostrarSi: preguntarEmbarazo },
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
      <div className="space-y-4 pt-4">
        <h1>No pudimos revisar tus respuestas</h1>
        <Aviso tipo="error">{error}</Aviso>
        <Link to="/sintomas" className="btn btn-primario">Volver a empezar</Link>
        <a href="tel:123" className="btn btn-urgente">Me siento muy mal: llamar al 123</a>
      </div>
    )
  }
  return (
    <RequiereMunicipio>
      <Flujo guardarComo="sintomas" nombre="Cuestionario de síntomas" preguntas={preguntas} onCancelar={() => nav('/sintomas')} onTerminar={terminar} />
    </RequiereMunicipio>
  )
}
