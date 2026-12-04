import { useNavigate } from 'react-router-dom'
import Flujo, { type Pregunta, type Valores } from '../../components/Flujo'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { evaluarSintomas } from '../../services'
import type { Respuesta, RespuestasSintomas, SignoAlarma, VariableModeloB } from '../../types'

const SNS = [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }, { valor: 'no_se', etiqueta: 'No sé' }]

const ALARMA: { id: SignoAlarma; titulo: string; ayuda?: string }[] = [
  { id: 'dolor_abdominal_intenso', titulo: '¿Tienes dolor de barriga fuerte o que no se quita?' },
  { id: 'vomito_persistente', titulo: '¿Has vomitado varias veces o no logras retener líquidos?' },
  { id: 'sangrado', titulo: '¿Has tenido sangrado por las encías o la nariz?' },
  { id: 'somnolencia', titulo: '¿Estás muy decaído, con mucho sueño o irritable?' },
  { id: 'mareo_al_pararse', titulo: '¿Te mareas o sientes que te desmayas al ponerte de pie?' },
  { id: 'dificultad_respirar', titulo: '¿Sientes que te cuesta respirar?' },
]

const SINTOMAS: { id: VariableModeloB; titulo: string }[] = [
  { id: 'fiebre', titulo: '¿Tienes o tuviste fiebre?' },
  { id: 'cefalea', titulo: '¿Tienes dolor de cabeza?' },
  { id: 'dolrretroo', titulo: '¿Tienes dolor detrás de los ojos?' },
  { id: 'malgias', titulo: '¿Tienes dolor en los músculos?' },
  { id: 'artralgia', titulo: '¿Tienes dolor en las articulaciones?' },
  { id: 'erupcionr', titulo: '¿Tienes manchas o puntos rojos en la piel?' },
  { id: 'diarrea', titulo: '¿Tienes diarrea?' },
]

const PREGUNTAS: Pregunta[] = [
  ...ALARMA.map((a): Pregunta => ({
    tipo: 'opciones', id: `alarma_${a.id}`, titulo: a.titulo, ayuda: 'Signo de alarma', opciones: SNS,
    // "Sí" o "No sé" en un signo de alarma → urgencias de inmediato, sin más preguntas.
    corta: (v) => v !== 'no',
  })),
  ...SINTOMAS.map((s): Pregunta => ({ tipo: 'opciones', id: s.id, titulo: s.titulo, opciones: SNS })),
  { tipo: 'numero', id: 'dias_enfermedad', titulo: '¿Hace cuántos días empezaron los síntomas?', ayuda: '0 = empezaron hoy.', min: 0, max: 30, unidad: 'días', permitirNoSe: true, inicial: 1 },
  { tipo: 'edad', id: 'edad', titulo: '¿Qué edad tiene la persona?', ayuda: 'La edad no sale de tu teléfono; solo se envía un rango.' },
  { tipo: 'opciones', id: 'sexo', titulo: '¿Cuál es el sexo de la persona?', opciones: [{ valor: 'f', etiqueta: 'Mujer' }, { valor: 'm', etiqueta: 'Hombre' }] },
  {
    tipo: 'opciones', id: 'embarazo', titulo: '¿Está en embarazo?', opciones: [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }],
    mostrarSi: (r) => r.sexo === 'f' && typeof r.edad === 'number' && r.edad >= 10 && r.edad <= 55,
  },
]

export function aRespuestasSintomas(v: Valores): RespuestasSintomas {
  const alarma: RespuestasSintomas['alarma'] = {}
  for (const a of ALARMA) { const x = v[`alarma_${a.id}`]; if (x !== undefined) alarma[a.id] = x as Respuesta }
  const sintomas: RespuestasSintomas['sintomas'] = {}
  for (const s of SINTOMAS) { const x = v[s.id]; if (x !== undefined) sintomas[s.id] = x as Respuesta }
  return {
    alarma, sintomas,
    dias_enfermedad: typeof v.dias_enfermedad === 'number' ? v.dias_enfermedad : null,
    edad: typeof v.edad === 'number' ? v.edad : null,
    sexo: v.sexo === 'f' || v.sexo === 'm' ? v.sexo : null,
    embarazo: v.embarazo === 'si',
  }
}

export default function CuestionarioSintomas() {
  const nav = useNavigate()
  return (
    <RequiereMunicipio>
      <Flujo nombre="Cuestionario de síntomas" preguntas={PREGUNTAS} onCancelar={() => nav('/sintomas')}
        onTerminar={(v) => {
          const respuestas = aRespuestasSintomas(v)
          nav('/sintomas/resultado', { state: { respuestas, resultado: evaluarSintomas(respuestas) }, replace: true })
        }} />
    </RequiereMunicipio>
  )
}
