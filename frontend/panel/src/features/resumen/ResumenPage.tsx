// Resumen: el panorama de los municipios de la sesión en una sola pantalla.
// Datos: ranking (3.2), estadísticas (3.4), reportes (3.5) y mapa de riesgo (3.1) de docs/contratos.md.
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../../shared/api'
import { titulo } from '../../shared/municipios'
import { useSesion } from '../../shared/sesion'
import Etiqueta, { EtiquetaNivel, type NivelRiesgo } from '../../shared/ui/Etiqueta'
import Icono, { type NombreIcono } from '../../shared/ui/Icono'
import Indicador from '../../shared/ui/Indicador'
import Pagina from '../../shared/ui/Pagina'
import Progreso from '../../shared/ui/Progreso'
import Simulado from '../../shared/ui/Simulado'
import Tarjeta from '../../shared/ui/Tarjeta'
import './Resumen.css'

type Zona = {
  posicion: number
  cod: string
  nombre: string
  departamento: string
  probabilidad: number | null
  nivel_riesgo: NivelRiesgo
}
type Ranking = { anio: number | null; semana: number | null; simulado: boolean; zonas: Zona[] }
type Semana = { anio: number; semana: number; tests: number | null; reportes: Record<string, number | null> }
type Estadisticas = { simulado: boolean; semanas: Semana[] }
type Reporte = { id: string; tipo: string; municipio: string | null; estado: string; creado_en: string; simulado: boolean }
type Reportes = { total: number; reportes: Reporte[] }
type Mapa = { simulado: boolean; valores: { cod: string; nivel_riesgo: NivelRiesgo }[] }

const numero = new Intl.NumberFormat('es-CO')
const TIPOS: Record<string, string> = { casos_en_zona: 'Casos en la zona', criadero: 'Criadero o foco', fumigacion_pendiente: 'Fumigación pendiente' }
const ESTADOS: Record<string, { texto: string; tono: 'aviso' | 'info' | 'ok' | 'neutro'; icono: NombreIcono }> = {
  recibido: { texto: 'Recibido', tono: 'aviso', icono: 'documento' },
  verificado: { texto: 'Verificado', tono: 'info', icono: 'check' },
  atendido: { texto: 'Atendido', tono: 'ok', icono: 'check' },
  descartado: { texto: 'Descartado', tono: 'neutro', icono: 'documento' },
}
const NIVELES_DONA: { nivel: NivelRiesgo; texto: string; color: string }[] = [
  { nivel: 'alto', texto: 'Riesgo alto', color: 'var(--alto)' },
  { nivel: 'medio', texto: 'Moderado', color: 'var(--medio)' },
  { nivel: 'bajo', texto: 'Riesgo bajo', color: 'var(--bajo)' },
  { nivel: 'sin_datos', texto: 'Sin predicción', color: 'var(--sin-datos)' },
]

function saludo(): string {
  const hora = new Date().getHours()
  return hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches'
}

function haceCuanto(fecha: string): string {
  const minutos = Math.max(0, Math.round((Date.now() - new Date(fecha).getTime()) / 60000))
  if (minutos < 60) return `Hace ${minutos} min`
  if (minutos < 60 * 24) return `Hace ${Math.round(minutos / 60)} h`
  return `Hace ${Math.round(minutos / 1440)} días`
}

/** Cuántos reportes hay en un estado: se pide una sola fila y se lee el total. */
const useTotalReportes = (estado: string) =>
  useQuery({ queryKey: ['reportes', 'total', estado], queryFn: () => api<Reportes>(`/v1/panel/reportes?tamano=1${estado && `&estado=${estado}`}`) })

export default function ResumenPage() {
  const { sesion } = useSesion()
  const ranking = useQuery({ queryKey: ['ranking', 5], queryFn: () => api<Ranking>('/v1/panel/ranking?limite=5') })
  const estadisticas = useQuery({ queryKey: ['estadisticas', 'resumen'], queryFn: () => api<Estadisticas>('/v1/panel/estadisticas') })
  const recientes = useQuery({ queryKey: ['reportes', 'recientes'], queryFn: () => api<Reportes>('/v1/panel/reportes?tamano=4') })
  const mapa = useQuery({ queryKey: ['mapa', 'municipios'], queryFn: () => api<Mapa>('/v1/mapa/riesgo?nivel=municipio'), staleTime: 300000 })
  const porRevisar = useTotalReportes('recibido')
  const atendidos = useTotalReportes('atendido')
  const descartados = useTotalReportes('descartado')

  // Los municipios de la sesión; admin (lista vacía) ve todo el país.
  const misNiveles = useMemo(() => {
    const propios = new Set(sesion?.municipios ?? [])
    const valores = (mapa.data?.valores ?? []).filter((v) => propios.size === 0 || propios.has(v.cod))
    const cuenta: Record<NivelRiesgo, number> = { alto: 0, medio: 0, bajo: 0, sin_datos: 0 }
    for (const v of valores) cuenta[v.nivel_riesgo] += 1
    return { total: valores.length, cuenta }
  }, [mapa.data, sesion])
  const dona = NIVELES_DONA.map((n) => ({ ...n, valor: misNiveles.cuenta[n.nivel] })).filter((n) => n.valor > 0)

  // Señales por semana: cuestionarios más reportes. Los grupos ocultos (menos de 5) no suman.
  const senales = (estadisticas.data?.semanas ?? []).map((s) => ({
    etiqueta: `S${s.semana}`,
    senales: (s.tests ?? 0) + Object.values(s.reportes).reduce<number>((a, b) => a + (b ?? 0), 0),
  }))
  const totalReportes = recientes.data?.total
  const validos = totalReportes !== undefined && descartados.data ? totalReportes - descartados.data.total : undefined
  const pctAtendidos = validos && atendidos.data ? Math.round((100 * atendidos.data.total) / validos) : null
  const haySimulado = ranking.data?.simulado || estadisticas.data?.simulado || mapa.data?.simulado || recientes.data?.reportes.some((r) => r.simulado)
  const error = ranking.error ?? estadisticas.error ?? recientes.error

  return (
    <Pagina
      titulo={saludo()}
      descripcion="Este es el panorama del dengue en tus municipios."
      acciones={<Link to="/exportar" className="btn btn-secundario"><Icono nombre="descargar" /> Exportar informe</Link>}
    >
      {haySimulado && (
        <p className="aviso">
          <Simulado /> Parte de lo que ves son datos de demostración: reportes y cuestionarios ficticios, rotulados en cada pantalla.
        </p>
      )}
      {error && <p role="alert" className="error">No se pudo cargar el resumen: {error.message}</p>}

      <div className="rejilla-indicadores">
        <Indicador icono="mapa" etiqueta="Municipios monitoreados" valor={mapa.isPending ? '…' : numero.format(misNiveles.total)}
          nota={ranking.data?.semana ? `Predicción de la semana ${ranking.data.semana} de ${ranking.data.anio}` : 'Aún sin predicción'} />
        <Indicador icono="pulso" tono="alerta" etiqueta="En riesgo alto" valor={mapa.isPending ? '…' : numero.format(misNiveles.cuenta.alto)}
          nota={misNiveles.total ? `${Math.round((100 * misNiveles.cuenta.alto) / misNiveles.total)} % de tus municipios` : undefined} />
        <Indicador icono="documento" tono="info" etiqueta="Reportes por revisar" valor={porRevisar.data ? numero.format(porRevisar.data.total) : '…'}
          nota={totalReportes !== undefined ? `de ${numero.format(totalReportes)} reportes recibidos` : undefined} />
        <Indicador icono="check" tono="ok" etiqueta="Reportes atendidos" valor={pctAtendidos === null ? '–' : `${pctAtendidos} %`}
          nota={atendidos.data && validos !== undefined ? `${numero.format(atendidos.data.total)} de ${numero.format(validos)} sin descartar` : undefined} />
      </div>

      <div className="rejilla-2-1">
        <Tarjeta titulo="Señales de la comunidad" descripcion="Cuestionarios y reportes de la app en las últimas 8 semanas">
          {senales.length === 0 ? (
            <p className="vacio">{estadisticas.isPending ? 'Cargando…' : 'Aún no hay señales de la app en tus municipios.'}</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={senales} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E1E7E3" />
                <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="senales" name="Señales" stroke="#1F7A74" strokeWidth={3} fill="#1F7A74" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Tarjeta>

        <Tarjeta titulo="Nivel de riesgo" descripcion="Cómo se reparten tus municipios">
          {misNiveles.total === 0 ? (
            <p className="vacio">{mapa.isPending ? 'Cargando…' : 'Sin datos del mapa.'}</p>
          ) : (
            <div className="dona">
              <div className="dona-grafica">
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie data={dona} dataKey="valor" nameKey="texto" innerRadius={58} outerRadius={88} paddingAngle={1} stroke="none">
                      {dona.map((n) => <Cell key={n.nivel} fill={n.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <p className="dona-centro"><strong>{numero.format(misNiveles.total)}</strong>municipios</p>
              </div>
              <ul className="dona-leyenda">
                {NIVELES_DONA.map((n) => (
                  <li key={n.nivel}>
                    <i style={{ background: n.color }} />
                    <span>{n.texto}</span>
                    <strong>{numero.format(misNiveles.cuenta[n.nivel])}</strong>
                    <small>{Math.round((100 * misNiveles.cuenta[n.nivel]) / misNiveles.total)} %</small>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Tarjeta>
      </div>

      <div className="rejilla-2-1">
        <Tarjeta
          titulo="Municipios prioritarios"
          descripcion="Ordenados por riesgo del modelo y señales de la comunidad"
          accion={<Link to="/mapa" className="tarjeta-enlace">Ver mapa completo →</Link>}
        >
          {(ranking.data?.zonas.length ?? 0) === 0 ? (
            <p className="vacio">{ranking.isPending ? 'Cargando…' : 'Ningún municipio tiene predicción ni señales todavía.'}</p>
          ) : (
            <ol className="prioritarios">
              {ranking.data!.zonas.map((z) => (
                <li key={z.cod}>
                  <span className="orden">{String(z.posicion).padStart(2, '0')}</span>
                  <Link to={`/municipio/${z.cod}`} className="quien">
                    <strong>{titulo(z.nombre)}</strong>
                    {z.probabilidad !== null && <Progreso valor={z.probabilidad} />}
                  </Link>
                  <EtiquetaNivel nivel={z.nivel_riesgo} />
                </li>
              ))}
            </ol>
          )}
        </Tarjeta>

        <Tarjeta titulo="Reportes recientes" descripcion="Lo último que envió la comunidad">
          {(recientes.data?.reportes.length ?? 0) === 0 ? (
            <p className="vacio">{recientes.isPending ? 'Cargando…' : 'Aún no hay reportes.'}</p>
          ) : (
            <ul className="actividad">
              {recientes.data!.reportes.map((r) => {
                const estado = ESTADOS[r.estado] ?? ESTADOS.recibido
                return (
                  <li key={r.id}>
                    <span className={`actividad-icono tono-${estado.tono === 'aviso' ? 'aviso' : estado.tono === 'ok' ? 'ok' : 'neutro'}`}><Icono nombre={estado.icono} /></span>
                    <div>
                      <strong>{TIPOS[r.tipo] ?? r.tipo}</strong> {r.simulado && <Simulado />}
                      <p>{r.municipio ? titulo(r.municipio) : 'Sin municipio'} · <Etiqueta tono={estado.tono}>{estado.texto}</Etiqueta></p>
                      <small>{haceCuanto(r.creado_en)}</small>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <Link to="/reportes" className="tarjeta-enlace actividad-todo">Ver todos los reportes</Link>
        </Tarjeta>
      </div>
    </Pagina>
  )
}
