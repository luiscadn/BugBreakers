import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Aviso } from '../../components/Avisos'
import { aRespuestasLugar } from '../../components/cuestionarios'
import Flujo, { type Pregunta, type Valores } from '../../components/Flujo'
import { aPaqueteLogica } from '../../components/paquete'
import RiskRings from '../../components/RiskRings'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { evaluarLugar, mensajes, ModeloNoDisponible, paqueteMunicipio } from '../../services'
import { useApp } from '../../state/AppState'

const SNS = [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }, { valor: 'no_se', etiqueta: 'No sé' }]

// 10 preguntas: zona, 6 del entorno, lluvia, calor y casos cerca.
const PREGUNTAS: Pregunta[] = [
  { tipo: 'opciones', id: 'zona', titulo: '¿Vives en zona urbana o rural?', opciones: [{ valor: 'urbana', etiqueta: 'Urbana (pueblo o ciudad)' }, { valor: 'rural', etiqueta: 'Rural (vereda o campo)' }] },
  { tipo: 'opciones', id: 'agua_almacenada', titulo: '¿Guardas agua en tanques, albercas o canecas?', ayuda: 'Agua quieta por varios días.', opciones: SNS },
  { tipo: 'opciones', id: 'cortes_agua', titulo: '¿Hay cortes de agua en tu barrio?', opciones: SNS },
  { tipo: 'opciones', id: 'llantas', titulo: '¿Hay llantas viejas cerca de tu casa?', opciones: SNS },
  { tipo: 'opciones', id: 'basura', titulo: '¿Se acumula basura cerca?', ayuda: 'Bolsas, escombros o lotes con desechos.', opciones: SNS },
  { tipo: 'opciones', id: 'recipientes', titulo: '¿Hay botellas, baldes o recipientes que se llenan con lluvia?', opciones: SNS },
  { tipo: 'opciones', id: 'vegetacion', titulo: '¿Hay mucha maleza o vegetación espesa alrededor?', opciones: SNS },
  { tipo: 'opciones', id: 'lluvia_2s', titulo: '¿Cuánto llovió en las últimas 2 semanas?', opciones: [
    { valor: 'nada', etiqueta: 'Nada' }, { valor: 'poca', etiqueta: 'Poca' }, { valor: 'normal', etiqueta: 'Lo normal' }, { valor: 'mucha', etiqueta: 'Mucha' }] },
  { tipo: 'opciones', id: 'calor', titulo: '¿Has sentido más o menos calor de lo normal?', opciones: [
    { valor: 'menos', etiqueta: 'Menos calor' }, { valor: 'igual', etiqueta: 'Igual que siempre' }, { valor: 'mas', etiqueta: 'Más calor' }] },
  { tipo: 'opciones', id: 'casos_cerca', titulo: '¿Sabes de casos de dengue cerca de ti?', ayuda: 'En tu familia, barrio o vereda.', opciones: SNS },
]

type Estado = { tipo: 'calculando' } | { tipo: 'error'; texto: string }

export default function CuestionarioLugar() {
  const nav = useNavigate()
  const { municipio } = useApp()
  const [estado, setEstado] = useState<Estado | null>(null)
  const [intento, setIntento] = useState(0)

  const terminar = async (v: Valores) => {
    if (!municipio) return
    setEstado({ tipo: 'calculando' })
    const respuestas = aRespuestasLugar(v, municipio.cod)
    try {
      // Offline-first: caché en IndexedDB, red si hay internet. El paquete trae lo que necesita el modelo.
      const { paquete } = await paqueteMunicipio(municipio.cod)
      if (!paquete) {
        setEstado({ tipo: 'error', texto: 'Sin internet y sin datos guardados de tu municipio. Abre la app una vez con internet para poder calcular el riesgo sin conexión.' })
        return
      }
      const resultado = await evaluarLugar(respuestas, aPaqueteLogica(paquete))
      nav('/lugar/resultado', { state: { respuestas, resultado }, replace: true })
    } catch (e) {
      setEstado({
        tipo: 'error',
        texto: e instanceof ModeloNoDisponible ? mensajes().modelo_no_disponible : 'No pudimos calcular el riesgo. Intenta de nuevo.',
      })
    }
  }

  return (
    <RequiereMunicipio>
      {estado?.tipo === 'calculando' && (
        <div role="status" className="flex flex-col items-center gap-4 pt-16">
          <RiskRings nivel="sin_datos" tamano="lg" />
          <p className="font-display text-h2">Calculando el riesgo de tu zona…</p>
        </div>
      )}
      {estado?.tipo === 'error' && (
        <div className="space-y-4 pt-4">
          <h1>No pudimos calcular el riesgo</h1>
          <Aviso tipo="error">{estado.texto}</Aviso>
          <button type="button" className="btn btn-primario" onClick={() => { setEstado(null); setIntento((n) => n + 1) }}>Volver a intentar</button>
          <Link to="/" className="btn btn-secundario">Volver al inicio</Link>
        </div>
      )}
      {estado === null && (
        <Flujo key={intento} nombre="Cuestionario del lugar" preguntas={PREGUNTAS} onCancelar={() => nav('/')} onTerminar={terminar} />
      )}
    </RequiereMunicipio>
  )
}
