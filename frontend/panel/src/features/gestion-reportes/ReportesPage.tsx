// Gestión de reportes (P3): mapa por celdas de ~1 km, lista y cambio de estado con motivo.
// Datos: GET /v1/panel/reportes y PATCH /v1/panel/reportes/{id} (contrato 3.5 y 3.6).
import { lazy, Suspense, useCallback, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../shared/api'
import { titulo } from '../../shared/municipios'
import { celdas as agrupar } from './celdas'

// El mapa se descarga aparte (MapLibre + deck.gl), como en el mapa nacional.
const MapaReportes = lazy(() => import('./MapaReportes'))
import Simulado from '../../shared/ui/Simulado'
import Etiqueta from '../../shared/ui/Etiqueta'
import Pagina from '../../shared/ui/Pagina'
import Tabla from '../../shared/ui/Tabla'
import Tarjeta from '../../shared/ui/Tarjeta'

type Estado = 'recibido' | 'verificado' | 'atendido' | 'descartado'
type Tipo = 'casos_en_zona' | 'criadero' | 'fumigacion_pendiente'
type Reporte = {
  id: string
  tipo: Tipo
  cod_divipola: string
  municipio: string | null
  celda_geo: string | null
  descripcion: string | null
  creado_en: string
  estado: Estado
  motivo_estado: string | null
  actualizado_en: string | null
  simulado: boolean
}
type Respuesta = { total: number; pagina: number; tamano: number; simulado: boolean; reportes: Reporte[] }

const ESTADOS: Record<Estado, string> = { recibido: 'Recibido', verificado: 'Verificado', atendido: 'Atendido', descartado: 'Descartado' }
const TIPOS: Record<Tipo, string> = { casos_en_zona: 'Casos en la zona', criadero: 'Criadero o foco', fumigacion_pendiente: 'Fumigación pendiente' }
// Mismas transiciones que valida la API.
const SIGUIENTES: Record<Estado, { a: Estado; texto: string }[]> = {
  recibido: [{ a: 'verificado', texto: 'Verificar' }, { a: 'descartado', texto: 'Descartar' }],
  verificado: [{ a: 'atendido', texto: 'Marcar atendido' }, { a: 'descartado', texto: 'Descartar' }],
  atendido: [],
  descartado: [],
}
const TONOS: Record<Estado, 'aviso' | 'info' | 'ok' | 'neutro'> = { recibido: 'aviso', verificado: 'info', atendido: 'ok', descartado: 'neutro' }
const TAMANO = 25
// El mapa pide hasta 200 reportes con los mismos filtros (el máximo que acepta la API).
const TAMANO_MAPA = 200
const fecha = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' })

export default function ReportesPage() {
  const [estado, setEstado] = useState<Estado | ''>('recibido')
  const [tipo, setTipo] = useState<Tipo | ''>('')
  const [pagina, setPagina] = useState(1)
  const [cambio, setCambio] = useState<{ reporte: Reporte; a: Estado } | null>(null)
  const [motivo, setMotivo] = useState('')
  const consultas = useQueryClient()

  const parametros = new URLSearchParams({ pagina: String(pagina), tamano: String(TAMANO) })
  if (estado) parametros.set('estado', estado)
  if (tipo) parametros.set('tipo', tipo)
  const lista = useQuery({
    queryKey: ['reportes', estado, tipo, pagina],
    queryFn: () => api<Respuesta>(`/v1/panel/reportes?${parametros}`),
  })
  const [celda, setCelda] = useState<string | null>(null)
  const paramMapa = new URLSearchParams({ pagina: '1', tamano: String(TAMANO_MAPA) })
  if (estado) paramMapa.set('estado', estado)
  if (tipo) paramMapa.set('tipo', tipo)
  const enMapa = useQuery({
    queryKey: ['reportes', 'mapa', estado, tipo],
    queryFn: () => api<Respuesta>(`/v1/panel/reportes?${paramMapa}`),
  })
  const zonas = useMemo(() => agrupar(enMapa.data?.reportes ?? []), [enMapa.data])
  const elegirCelda = useCallback((id: string | null) => { setCelda(id); setCambio(null) }, [])
  // Con una zona elegida, la tabla muestra los reportes de esa celda (sin paginar); si no, la página actual.
  const filas = celda ? (enMapa.data?.reportes ?? []).filter((r) => r.celda_geo === celda) : (lista.data?.reportes ?? [])

  const guardar = useMutation({
    mutationFn: () =>
      api<Reporte>(`/v1/panel/reportes/${cambio!.reporte.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: cambio!.a, motivo: motivo.trim() }),
      }),
    onSuccess: () => {
      setCambio(null)
      setMotivo('')
      consultas.invalidateQueries({ queryKey: ['reportes'] })
    },
  })

  const filtrar = (cambiar: () => void) => {
    cambiar()
    setPagina(1)
    setCambio(null)
    setCelda(null)
  }
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    guardar.mutate()
  }
  const paginas = lista.data ? Math.max(1, Math.ceil(lista.data.total / TAMANO)) : 1

  return (
    <Pagina
      titulo="Gestión de reportes"
      descripcion="Reportes anónimos de la comunidad. No son casos confirmados y no cuentan como señal hasta ser verificados."
    >
      <div className="filtros">
        <label>
          Estado
          <select value={estado} onChange={(e) => filtrar(() => setEstado(e.target.value as Estado | ''))}>
            <option value="">Todos</option>
            {Object.entries(ESTADOS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
        <label>
          Tipo
          <select value={tipo} onChange={(e) => filtrar(() => setTipo(e.target.value as Tipo | ''))}>
            <option value="">Todos</option>
            {Object.entries(TIPOS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
      </div>

      <Suspense fallback={<p className="pista">Cargando mapa…</p>}>
        <MapaReportes celdas={zonas} elegida={celda} alElegir={elegirCelda} />
      </Suspense>
      {enMapa.data && (
        <p className="pista">
          {zonas.length} zonas en el mapa
          {enMapa.data.total > TAMANO_MAPA && ` · se muestran los ${TAMANO_MAPA} reportes más recientes de ${enMapa.data.total}`}
          {enMapa.data.reportes.some((r) => !r.celda_geo) && ' · los reportes sin zona solo están en la lista'}
        </p>
      )}

      {lista.isPending && <p>Cargando…</p>}
      {lista.error && <p role="alert" className="error">{lista.error.message}</p>}
      {lista.data && filas.length === 0 && <p>No hay reportes con ese filtro.</p>}

      {lista.data && filas.length > 0 && (
        <>
          <Tarjeta
            titulo="Reportes"
            descripcion={celda
              ? `${filas.length} ${filas.length === 1 ? 'reporte' : 'reportes'} en la zona ${celda} · zona de cerca de 1 km, nunca un punto exacto`
              : `${lista.data.total} encontrados · página ${pagina} de ${paginas} · la ubicación es una zona de cerca de 1 km, nunca un punto exacto`}
            relleno={false}
          >
          {celda && (
            <p className="pista zona-elegida">
              Solo la zona elegida en el mapa.
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => setCelda(null)}>Ver todos</button>
            </p>
          )}
          <Tabla>
              <thead>
                <tr><th>Recibido</th><th>Tipo</th><th>Municipio y zona</th><th>Descripción</th><th>Estado</th><th>Acción</th></tr>
              </thead>
              <tbody>
                {filas.map((r) => (
                  <tr key={r.id}>
                    <td>{fecha.format(new Date(r.creado_en))}</td>
                    <td>{TIPOS[r.tipo] ?? r.tipo} {r.simulado && <Simulado />}</td>
                    <td>{r.municipio ? titulo(r.municipio) : r.cod_divipola}<br /><small>{r.celda_geo ?? 'sin zona'}</small></td>
                    <td>{r.descripcion ?? <em>Sin descripción</em>}</td>
                    <td>
                      <Etiqueta tono={TONOS[r.estado]}>{ESTADOS[r.estado]}</Etiqueta>
                      {r.motivo_estado && <><br /><small>{r.motivo_estado}</small></>}
                    </td>
                    <td className="acciones">
                      {SIGUIENTES[r.estado].length === 0 && <small>Cerrado</small>}
                      {SIGUIENTES[r.estado].map((s) => (
                        <button key={s.a} type="button" className="btn btn-secundario btn-chico" onClick={() => { setCambio({ reporte: r, a: s.a }); setMotivo(''); guardar.reset() }}>
                          {s.texto}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
          </Tabla>
          </Tarjeta>
          {!celda && <div className="paginas">
            <button type="button" className="btn btn-secundario btn-chico" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>← Anterior</button>
            <button type="button" className="btn btn-secundario btn-chico" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente →</button>
          </div>}
        </>
      )}

      {cambio && (
        <form className="cambio-estado" onSubmit={enviar}>
          <h2>Pasar a «{ESTADOS[cambio.a]}»</h2>
          <p>{TIPOS[cambio.reporte.tipo]} · {cambio.reporte.descripcion ?? 'sin descripción'}</p>
          <label>
            Motivo (obligatorio, queda en la auditoría)
            <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} minLength={5} maxLength={280} required rows={3} autoFocus />
          </label>
          {guardar.error && <p role="alert" className="error">{guardar.error.message}</p>}
          <div className="paginas">
            <button type="submit" className="btn btn-primario" disabled={guardar.isPending || motivo.trim().length < 5}>
              {guardar.isPending ? 'Guardando…' : 'Guardar cambio'}
            </button>
            <button type="button" className="btn btn-secundario" onClick={() => setCambio(null)}>Cancelar</button>
          </div>
        </form>
      )}
    </Pagina>
  )
}
