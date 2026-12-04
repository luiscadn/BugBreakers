import { useNavigate } from 'react-router-dom'
import Flujo, { type Pregunta, type Valores } from '../../components/Flujo'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { evaluarLugar } from '../../services'
import { useApp } from '../../state/AppState'
import type { RespuestasLugar } from '../../types'

const SI_NO = [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }]

const PREGUNTAS: Pregunta[] = [
  { tipo: 'opciones', id: 'zona', titulo: '¿Vives en zona urbana o rural?', opciones: [{ valor: 'urbana', etiqueta: 'Urbana (pueblo o ciudad)' }, { valor: 'rural', etiqueta: 'Rural (vereda o campo)' }] },
  { tipo: 'opciones', id: 'agua_almacenada', titulo: '¿Guardas agua en tanques, albercas o canecas?', ayuda: 'Agua quieta por varios días.', opciones: SI_NO },
  { tipo: 'opciones', id: 'cortes_agua', titulo: '¿Hay cortes de agua en tu barrio?', opciones: SI_NO },
  { tipo: 'opciones', id: 'llantas', titulo: '¿Hay llantas viejas cerca de tu casa?', opciones: SI_NO },
  { tipo: 'opciones', id: 'basura', titulo: '¿Se acumula basura cerca?', ayuda: 'Bolsas, escombros o lotes con desechos.', opciones: SI_NO },
  { tipo: 'opciones', id: 'recipientes', titulo: '¿Hay botellas, baldes o recipientes que se llenan con lluvia?', opciones: SI_NO },
  { tipo: 'opciones', id: 'vegetacion', titulo: '¿Hay mucha maleza o vegetación espesa alrededor?', opciones: SI_NO },
  { tipo: 'opciones', id: 'lluvia_2s', titulo: '¿Cuánto llovió en las últimas 2 semanas?', opciones: [
    { valor: 'nada', etiqueta: 'Nada' }, { valor: 'poca', etiqueta: 'Poca' }, { valor: 'normal', etiqueta: 'Lo normal' }, { valor: 'mucha', etiqueta: 'Mucha' }] },
  { tipo: 'opciones', id: 'calor', titulo: '¿Has sentido más o menos calor de lo normal?', opciones: [
    { valor: 'menos', etiqueta: 'Menos calor' }, { valor: 'igual', etiqueta: 'Igual que siempre' }, { valor: 'mas', etiqueta: 'Más calor' }] },
  { tipo: 'opciones', id: 'casos_cerca', titulo: '¿Sabes de casos de dengue cerca de ti?', ayuda: 'En tu familia, barrio o vereda.', opciones: SI_NO },
]

const BOOLEANOS = ['agua_almacenada', 'cortes_agua', 'llantas', 'basura', 'recipientes', 'vegetacion', 'casos_cerca'] as const

export function aRespuestasLugar(v: Valores): RespuestasLugar {
  const r: Record<string, unknown> = { zona: v.zona, lluvia_2s: v.lluvia_2s, calor: v.calor }
  for (const k of BOOLEANOS) r[k] = v[k] === 'si'
  return r as unknown as RespuestasLugar
}

export default function CuestionarioLugar() {
  const nav = useNavigate()
  const { paquete } = useApp()
  return (
    <RequiereMunicipio>
      <Flujo nombre="Cuestionario del lugar" preguntas={PREGUNTAS} onCancelar={() => nav('/')}
        onTerminar={(v) => {
          const respuestas = aRespuestasLugar(v)
          nav('/lugar/resultado', { state: { respuestas, resultado: evaluarLugar(respuestas, paquete) } })
        }} />
    </RequiereMunicipio>
  )
}
