// Serie del municipio (P4): casos notificados, canal endémico, predicción del Modelo A y señales de la app.
// Datos: GET /v1/panel/zonas/{cod}/serie (docs/contratos.md, 3.3).
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../../shared/api'
import { useSesion } from '../../shared/sesion'
import { nombreTitulo } from '../ranking-mapa/datosMapa'
import type { Nivel } from '../ranking-mapa/niveles'
import Simulado from '../../shared/ui/Simulado'
import { EtiquetaNivel } from '../../shared/ui/Etiqueta'
import Indicador from '../../shared/ui/Indicador'
import Pagina from '../../shared/ui/Pagina'
import Tarjeta from '../../shared/ui/Tarjeta'

type Punto = {
  anio: number
  semana: number
  casos: number | null
  incidencia_100k: number | null
  limite_canal_endemico: number | null
  probabilidad: number | null
  nivel_riesgo: Nivel
  tests: number | null
  tests_recomendacion: number | null
  reportes: number | null
}
type Serie = {
  cod: string
  nombre: string
  fecha_dato: string | null
  casos_hasta: { anio: number; semana: number } | null
  simulado: boolean
  puntos: Punto[]
}
type Municipio = { cod_divipola: string; nombre: string; departamento: string }

const RANGOS = [
  { semanas: 52, texto: 'Último año con datos' },
  { semanas: 104, texto: 'Últimos 2 años' },
  { semanas: 0, texto: 'Todo' },
]
const COLOR = { casos: '#1F7A74', canal: '#D95335', prob: '#6B4FA0', tests: '#1F7A74', prueba: '#0F3B3D', reportes: '#E0A030' }
const numero = new Intl.NumberFormat('es-CO')

const etiquetaMunicipio = (m: Municipio) =>
  `${nombreTitulo(m.nombre)} · ${nombreTitulo(m.departamento)} (${m.cod_divipola})`

export default function SerieMunicipioPage() {
  const { cod } = useParams()
  const navegar = useNavigate()
  const { sesion } = useSesion()
  const [rango, setRango] = useState(104)
  const [busqueda, setBusqueda] = useState('')

  const catalogo = useQuery({
    queryKey: ['municipios'],
    queryFn: () => api<Municipio[]>('/v1/municipios'),
    staleTime: Infinity,
  })
  // Una entidad solo puede elegir sus municipios; admin (lista vacía) los ve todos.
  const municipios = useMemo(() => {
    const propios = new Set(sesion?.municipios ?? [])
    return (catalogo.data ?? []).filter((m) => propios.size === 0 || propios.has(m.cod_divipola))
  }, [catalogo.data, sesion])

  // Sin municipio en la URL, una entidad entra directo al primero de los suyos.
  useEffect(() => {
    if (!cod && sesion?.municipios.length) navegar(`/municipio/${sesion.municipios[0]}`, { replace: true })
  }, [cod, sesion, navegar])

  const serie = useQuery({
    queryKey: ['serie', cod],
    queryFn: () => api<Serie>(`/v1/panel/zonas/${cod}/serie`),
    enabled: Boolean(cod),
  })

  const elegir = (texto: string) => {
    setBusqueda(texto)
    const codigo = texto.match(/\((\d{5})\)$/)?.[1]
    if (codigo) {
      navegar(`/municipio/${codigo}`)
      setBusqueda('')
    }
  }

  const datos = useMemo(() => {
    const puntos = serie.data?.puntos ?? []
    const visibles = rango ? puntos.slice(-rango) : puntos
    return visibles.map((p) => ({
      ...p,
      etiqueta: `${p.anio}-S${String(p.semana).padStart(2, '0')}`,
      probabilidad_pct: p.probabilidad === null ? null : Math.round(p.probabilidad * 100),
    }))
  }, [serie.data, rango])

  const conSenales = datos.filter((p) => p.tests !== 0 || p.reportes !== 0 || p.tests_recomendacion !== 0)
  const hayOcultos = conSenales.some((p) => p.tests === null || p.reportes === null || p.tests_recomendacion === null)
  const conCanal = datos.filter((p) => p.casos !== null && p.limite_canal_endemico !== null)
  const sobreCanal = conCanal.filter((p) => p.casos! > p.limite_canal_endemico!).length
  const ultimaPrediccion = [...datos].reverse().find((p) => p.probabilidad !== null)
  const totalCasos = datos.reduce((suma, p) => suma + (p.casos ?? 0), 0)

  return (
    <Pagina
      titulo={serie.data ? nombreTitulo(serie.data.nombre) : 'Serie del municipio'}
      descripcion="Casos notificados, canal endémico, predicción del modelo y señales de la app, semana a semana."
    >

      <div className="filtros">
        <label>
          Municipio
          <input
            list="lista-municipios"
            value={busqueda}
            onChange={(e) => elegir(e.target.value)}
            placeholder={catalogo.isPending ? 'Cargando municipios…' : 'Escribe el nombre y elige de la lista'}
          />
          <datalist id="lista-municipios">
            {municipios.map((m) => (
              <option key={m.cod_divipola} value={etiquetaMunicipio(m)} />
            ))}
          </datalist>
        </label>
        <div className="capas" role="group" aria-label="Periodo">
          {RANGOS.map((r) => (
            <button key={r.semanas} type="button" aria-pressed={rango === r.semanas} onClick={() => setRango(r.semanas)}>
              {r.texto}
            </button>
          ))}
        </div>
      </div>

      {catalogo.error && <p role="alert" className="error">No se pudo cargar la lista de municipios: {catalogo.error.message}</p>}
      {!cod && <p className="pista">Elige un municipio para ver sus casos, el canal endémico y la predicción.</p>}
      {cod && serie.isPending && <p>Cargando la serie…</p>}
      {serie.error && <p role="alert" className="error">{serie.error.message}</p>}

      {serie.data && (
        <>
          {serie.data.simulado && (
            <p className="aviso">
              <Simulado /> Esta serie incluye datos de demostración: señales de la app
              ficticias o predicciones que no vienen del Modelo A.
            </p>
          )}

          <div className="rejilla-indicadores">
            <Indicador icono="documento" tono="info" etiqueta="Casos notificados" valor={numero.format(totalCasos)} nota="en el periodo elegido" />
            <Indicador icono="pulso" tono="alerta" etiqueta="Semanas sobre el canal endémico"
              valor={conCanal.length ? `${sobreCanal} de ${conCanal.length}` : 'Sin dato'} nota="lo que hoy dispara la alerta" />
            <Indicador icono="mapa" etiqueta="Probabilidad de brote"
              valor={ultimaPrediccion ? `${ultimaPrediccion.probabilidad_pct} %` : '–'}
              nota={ultimaPrediccion
                ? <><EtiquetaNivel nivel={ultimaPrediccion.nivel_riesgo} /> semana {ultimaPrediccion.semana} de {ultimaPrediccion.anio}</>
                : 'El modelo aún no ha emitido predicciones'} />
          </div>

          <Tarjeta titulo="Casos, canal endémico y predicción" descripcion="El área son los casos; la línea punteada, el límite del canal endémico; los puntos, la probabilidad de brote">
          {datos.length === 0 ? (
            <p className="pista">Este municipio no tiene casos, predicciones ni señales registradas.</p>
          ) : (
            <div className="grafica">
              <ResponsiveContainer width="100%" height={340}>
                <ComposedChart data={datos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="etiqueta" minTickGap={48} />
                  <YAxis yAxisId="casos" allowDecimals={false} label={{ value: 'Casos', angle: -90, position: 'insideLeft' }} />
                  <YAxis yAxisId="prob" orientation="right" domain={[0, 100]} unit=" %" />
                  <Tooltip />
                  <Legend />
                  <Area yAxisId="casos" type="monotone" dataKey="casos" name="Casos notificados" stroke={COLOR.casos} fill={COLOR.casos} fillOpacity={0.18} />
                  <Line yAxisId="casos" type="monotone" dataKey="limite_canal_endemico" name="Límite del canal endémico" stroke={COLOR.canal} strokeDasharray="6 4" strokeWidth={2} dot={false} />
                  <Line yAxisId="prob" type="monotone" dataKey="probabilidad_pct" name="Probabilidad de brote (%)" stroke={COLOR.prob} strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="pista">
            El canal endémico es lo que se usa hoy: alerta cuando los casos de la semana superan lo habitual
            (percentil 75 de los 5 años previos).
            {serie.data.casos_hasta &&
              ` Los casos del SIVIGILA llegan hasta la semana ${serie.data.casos_hasta.semana} de ${serie.data.casos_hasta.anio}; se publican con meses de retraso.`}
            {serie.data.fecha_dato && ` Última predicción emitida el ${serie.data.fecha_dato}.`}
          </p>

          </Tarjeta>

          <Tarjeta titulo={<>Señales de la app por semana {serie.data.simulado && <Simulado />}</>}>
          {conSenales.length === 0 ? (
            <p className="pista">Aún no hay cuestionarios ni reportes de la app en este municipio.</p>
          ) : (
            <>
              <div className="grafica">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={conSenales} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="etiqueta" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="tests" name="Cuestionarios de síntomas" fill={COLOR.tests} />
                    <Bar dataKey="tests_recomendacion" name="Con recomendación de prueba" fill={COLOR.prueba} />
                    <Bar dataKey="reportes" name="Reportes de la comunidad" fill={COLOR.reportes} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {hayOcultos && (
                <p className="pista">Las barras que faltan son grupos de menos de 5 registros: no se muestran, por privacidad.</p>
              )}
            </>
          )}
          </Tarjeta>
        </>
      )}
    </Pagina>
  )
}
