// Gestión de reportes (P3): resumen, filtros, mapa por celdas de ~1 km, lista y cambio de estado con motivo.
// Datos: GET /v1/panel/reportes y PATCH /v1/panel/reportes/{id} (contrato 3.5 y 3.6).
import { descargarXlsx } from '../../shared/xlsx'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../shared/api'
import { titulo, useMisMunicipios } from '../../shared/municipios'
import Etiqueta from '../../shared/ui/Etiqueta'
import Icono from '../../shared/ui/Icono'
import Indicador from '../../shared/ui/Indicador'
import Simulado from '../../shared/ui/Simulado'
import { useComunas } from '../ranking-mapa/datosMapa'
import CajonReporte from './CajonReporte'
import { celdas as agrupar } from './celdas'
import { ESTADOS, SIGUIENTES, TIPOS, TONOS, type Estado, type Reporte, type Respuesta, type Tipo } from './tipos'
import { celdaEnComuna } from './zona'
import './Reportes.css'

// El mapa se descarga aparte (MapLibre + deck.gl), como el mapa nacional.
const MapaReportes = lazy(() => import('./MapaReportes'))

// shortcut: se piden los 200 reportes más recientes del filtro (el máximo de la API) y la búsqueda, la zona,
// la celda y las páginas se resuelven en el navegador. Si un filtro tiene más de 200, se avisa en pantalla.
const TOPE = 200
const POR_PAGINA = 20
const dia = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' })
const hora = new Intl.DateTimeFormat('es-CO', { timeStyle: 'short' })
const numero = new Intl.NumberFormat('es-CO')

/** Cuántos reportes hay en un estado: se pide una sola fila y se lee el total. */
const useTotal = (estado: Estado | '') =>
  useQuery({ queryKey: ['reportes', 'total', estado], queryFn: () => api<Respuesta>(`/v1/panel/reportes?tamano=1${estado && `&estado=${estado}`}`) })

export default function ReportesPage() {
  const [estado, setEstado] = useState<Estado | ''>('recibido')
  const [tipo, setTipo] = useState<Tipo | ''>('')
  const [cod, setCod] = useState('')
  const [comuna, setComuna] = useState('')
  const [celda, setCelda] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  const [abierto, setAbierto] = useState<{ id: string; destino: Estado | null } | null>(null)
  const [aviso, setAviso] = useState('')
  const consultas = useQueryClient()
  const { municipios } = useMisMunicipios()
  const comunasGeo = useComunas()

  const parametros = new URLSearchParams({ pagina: '1', tamano: String(TOPE) })
  if (estado) parametros.set('estado', estado)
  if (tipo) parametros.set('tipo', tipo)
  if (cod) parametros.set('cod', cod)
  const lista = useQuery({
    queryKey: ['reportes', 'lista', estado, tipo, cod],
    queryFn: () => api<Respuesta>(`/v1/panel/reportes?${parametros}`),
  })
  const totales = { todos: useTotal(''), recibido: useTotal('recibido'), verificado: useTotal('verificado'), atendido: useTotal('atendido') }

  // Comunas del municipio elegido: son las opciones del filtro de zona.
  const comunas = useMemo(
    () => (cod ? (comunasGeo.data?.features ?? []).filter((f) => f.properties.cod_mpio === cod) : [])
      .sort((a, b) => a.properties.nombre.localeCompare(b.properties.nombre, 'es', { numeric: true })),
    [comunasGeo.data, cod],
  )
  const comunaElegida = comunas.find((f) => f.properties.id === comuna)
  const zonaDe = useCallback(
    (r: Reporte) => comunas.find((f) => celdaEnComuna(r.celda_geo, f.geometry))?.properties,
    [comunas],
  )

  // Filtros que resuelve el navegador sobre lo ya cargado: zona (comuna), celda del mapa y texto.
  const cargados = lista.data?.reportes ?? []
  const enZona = useMemo(
    () => (comunaElegida ? cargados.filter((r) => celdaEnComuna(r.celda_geo, comunaElegida.geometry)) : cargados),
    [cargados, comunaElegida],
  )
  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLocaleLowerCase('es')
    return enZona.filter((r) =>
      (!celda || r.celda_geo === celda) &&
      (!texto || `${TIPOS[r.tipo]?.texto} ${r.municipio ?? ''} ${r.descripcion ?? ''} ${r.id}`.toLocaleLowerCase('es').includes(texto)))
  }, [enZona, celda, busqueda])
  const zonasMapa = useMemo(() => agrupar(enZona), [enZona])
  const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA))
  const enPagina = visibles.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
  const reporteAbierto = abierto ? cargados.find((r) => r.id === abierto.id) : undefined

  const guardar = useMutation({
    mutationFn: ({ id, a, motivo }: { id: string; a: Estado; motivo: string }) =>
      api<Reporte>(`/v1/panel/reportes/${id}`, { method: 'PATCH', body: JSON.stringify({ estado: a, motivo }) }),
    onSuccess: (r) => {
      setAbierto(null)
      setAviso(r.estado === 'verificado'
        ? 'Reporte verificado: ya cuenta como señal. Cuando se intervenga, márcalo como atendido.'
        : `Reporte marcado como ${ESTADOS[r.estado].toLocaleLowerCase('es')}`)
      consultas.invalidateQueries({ queryKey: ['reportes'] })
    },
  })
  useEffect(() => {
    if (!aviso) return
    const t = window.setTimeout(() => setAviso(''), 4000)
    return () => window.clearTimeout(t)
  }, [aviso])

  // Cualquier cambio de filtro vuelve a la primera página y suelta la celda del mapa.
  const filtrar = (cambiar: () => void) => {
    cambiar()
    setPagina(1)
    setCelda(null)
  }
  const elegirCelda = useCallback((id: string | null) => { setCelda(id); setPagina(1) }, [])
  const limpiar = () => filtrar(() => { setEstado(''); setTipo(''); setCod(''); setComuna(''); setBusqueda('') })
  const abrir = (r: Reporte, destino: Estado | null = null) => { guardar.reset(); setAbierto({ id: r.id, destino }) }

  // Filtros activos, cada uno con su forma de quitarlo.
  const activos = [
    estado && { clave: 'estado', texto: `Estado: ${ESTADOS[estado]}`, quitar: () => setEstado('') },
    tipo && { clave: 'tipo', texto: `Tipo: ${TIPOS[tipo].texto}`, quitar: () => setTipo('') },
    cod && { clave: 'cod', texto: `Municipio: ${titulo(municipios.find((m) => m.cod_divipola === cod)?.nombre ?? cod)}`, quitar: () => { setCod(''); setComuna('') } },
    comunaElegida && { clave: 'zona', texto: `Zona: ${titulo(comunaElegida.properties.nombre)}`, quitar: () => setComuna('') },
    celda && { clave: 'celda', texto: `Zona del mapa: ${titulo(zonasMapa.find((z) => z.id === celda)?.municipio ?? '')} (${celda})`.replace(':  (', ': ('), quitar: () => setCelda(null) },
    busqueda.trim() && { clave: 'texto', texto: `Texto: «${busqueda.trim()}»`, quitar: () => setBusqueda('') },
  ].filter((x): x is { clave: string; texto: string; quitar: () => void } => Boolean(x))

  // Lo que se ve en la tabla, con los filtros aplicados. Lo usan el CSV y el Excel.
  const filasDescarga = () => [
    ['id', 'recibido', 'tipo', 'cod_divipola', 'municipio', 'zona', 'celda', 'estado', 'descripcion', 'simulado'],
    ...visibles.map((r) => [r.id, r.creado_en, TIPOS[r.tipo]?.texto ?? r.tipo, r.cod_divipola, r.municipio ?? '', zonaDe(r)?.nombre ?? '', r.celda_geo ?? '', ESTADOS[r.estado], r.descripcion ?? '', r.simulado ? 'si' : 'no']),
  ]
  const nombreDescarga = `reportes_${cod || 'todos'}_${estado || 'todos'}`
  const descargarExcel = () => descargarXlsx(`${nombreDescarga}.xlsx`, filasDescarga(), 'Reportes')
  const descargar = () => {
    const celdaCsv = (v: string) => `"${v.replace(/"/g, '""')}"`
    const csv = filasDescarga().map((f) => f.map(celdaCsv).join(';')).join('\n')
    const enlace = document.createElement('a')
    enlace.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    enlace.download = `${nombreDescarga}.csv`
    enlace.click()
    URL.revokeObjectURL(enlace.href)
  }

  const haySimulado = lista.data?.simulado || Object.values(totales).some((t) => t.data?.simulado)
  const total = (t: { data?: Respuesta }) => (t.data ? numero.format(t.data.total) : '…')

  return (
    <div className="reportes">
      <section className="reportes-hero">
        <div>
          <p className="antetitulo"><i /> <b>Centro de gestión</b> {haySimulado && <>· <Simulado /></>}</p>
          <h1>Reportes que impulsan <em>acciones en territorio</em></h1>
          <p>Revisa las señales anónimas de la comunidad, valida su contexto y coordina una respuesta oportuna.</p>
          <div className="reportes-hero-acciones">
            <a href="#bandeja" className="btn btn-primario" onClick={() => filtrar(() => setEstado('recibido'))}>Revisar pendientes <Icono nombre="flecha" /></a>
            {lista.dataUpdatedAt > 0 && <span><Icono nombre="reloj" /> Actualizado a las {hora.format(lista.dataUpdatedAt)}</span>}
          </div>
        </div>
        <div className="reportes-hero-imagen" role="img" aria-label="Ilustración: una trabajadora de salud revisa señales de la comunidad en un mapa">
          <p className="tarjeta-flotante"><span><Icono nombre="check" /></span><strong>{total(totales.verificado)} {totales.verificado.data?.total === 1 ? 'verificado' : 'verificados'}</strong><small>en total</small></p>
        </div>
      </section>

      <div className="rejilla-indicadores">
        <Indicador icono="documento" etiqueta="Reportes recibidos" valor={total(totales.todos)} nota="En tus municipios" simulado={totales.todos.data?.simulado} />
        <Indicador icono="reloj" tono="alerta" etiqueta="Por verificar" valor={total(totales.recibido)} nota="Requieren revisión" simulado={totales.recibido.data?.simulado} />
        <Indicador icono="check" tono="info" etiqueta="Verificados" valor={total(totales.verificado)} nota="Ya cuentan como señal" simulado={totales.verificado.data?.simulado} />
        <Indicador icono="personas" tono="ok" etiqueta="Atendidos" valor={total(totales.atendido)} nota="Intervención registrada" simulado={totales.atendido.data?.simulado} />
      </div>

      <section className="bandeja" id="bandeja">
        <header className="bandeja-cabecera">
          <div>
            <span className="rotulo">Bandeja territorial</span>
            <h2>Gestión de reportes</h2>
            <p>La ubicación es una zona aproximada de 1 km, nunca un punto exacto. No son casos confirmados.</p>
          </div>
          <div className="bandeja-descargas" role="group" aria-label="Descargar la lista filtrada">
            <button type="button" className="btn btn-secundario" onClick={descargarExcel} disabled={visibles.length === 0}><Icono nombre="descargar" /> Excel</button>
            <button type="button" className="btn btn-secundario" onClick={descargar} disabled={visibles.length === 0}><Icono nombre="descargar" /> CSV</button>
          </div>
        </header>

        <div className="bandeja-filtros">
          <label className="campo-buscar">
            <Icono nombre="buscar" />
            <span className="solo-lectores">Buscar en los reportes</span>
            <input type="search" value={busqueda} onChange={(e) => filtrar(() => setBusqueda(e.target.value))} placeholder="Buscar por municipio, tipo o descripción…" />
          </label>
          <label>
            <span>Estado</span>
            <select value={estado} onChange={(e) => filtrar(() => setEstado(e.target.value as Estado | ''))}>
              <option value="">Todos</option>
              {Object.entries(ESTADOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          <label>
            <span>Tipo de reporte</span>
            <select value={tipo} onChange={(e) => filtrar(() => setTipo(e.target.value as Tipo | ''))}>
              <option value="">Todos</option>
              {Object.entries(TIPOS).map(([v, t]) => <option key={v} value={v}>{t.texto}</option>)}
            </select>
          </label>
          <label>
            <span>Municipio</span>
            {municipios.length > 0 && municipios.length <= 60 ? (
              <select value={cod} onChange={(e) => filtrar(() => { setCod(e.target.value); setComuna('') })}>
                <option value="">Todos</option>
                {municipios.map((m) => <option key={m.cod_divipola} value={m.cod_divipola}>{titulo(m.nombre)}</option>)}
              </select>
            ) : (
              // Administración ve los 1.122: se escribe el código en vez de recorrer una lista enorme.
              <input value={cod} inputMode="numeric" placeholder="Código DANE (5 dígitos)"
                onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 5); if (v.length === 5 || v === '') filtrar(() => { setCod(v); setComuna('') }) }} />
            )}
          </label>
          <label>
            <span>Zona</span>
            <select value={comuna} disabled={comunas.length === 0} onChange={(e) => filtrar(() => setComuna(e.target.value))}>
              <option value="">{!cod ? 'Elige un municipio' : comunas.length ? 'Todas' : 'Sin comunas en el mapa'}</option>
              {comunas.map((f) => <option key={f.properties.id} value={f.properties.id}>{titulo(f.properties.nombre)}</option>)}
            </select>
          </label>
        </div>

        {activos.length > 0 && (
          <div className="filtros-activos" aria-label="Filtros activos">
            {activos.map((f) => (
              <button key={f.clave} type="button" onClick={() => filtrar(f.quitar)} aria-label={`Quitar el filtro ${f.texto}`}>{f.texto} <Icono nombre="cerrar" /></button>
            ))}
            <button type="button" className="limpiar" onClick={limpiar}>Limpiar filtros</button>
          </div>
        )}

        <Suspense fallback={<p className="pista">Cargando mapa…</p>}>
          <MapaReportes celdas={zonasMapa} elegida={celda} alElegir={elegirCelda} />
        </Suspense>

        <p className="bandeja-meta" role="status">
          <strong>{numero.format(visibles.length)}</strong> {visibles.length === 1 ? 'reporte visible' : 'reportes visibles'} · página {pagina} de {paginas}
          {lista.data && lista.data.total > TOPE && <> · se cargaron los {TOPE} más recientes de {numero.format(lista.data.total)}: afina los filtros para ver el resto</>}
          {comunaElegida && <> · la zona se calcula con el centro de cada celda</>}
        </p>

        {lista.isPending && <p className="pista">Cargando reportes…</p>}
        {lista.error && <p role="alert" className="error">{lista.error.message}</p>}

        {lista.data && visibles.length === 0 && (
          <div className="sin-reportes">
            <span><Icono nombre="buscar" /></span>
            <strong>No encontramos reportes</strong>
            <p>Prueba cambiando los filtros o el texto de búsqueda.</p>
            <button type="button" className="btn btn-secundario" onClick={limpiar}>Limpiar filtros</button>
          </div>
        )}

        <ul className="lista-reportes">
          {enPagina.map((r) => {
            const t = TIPOS[r.tipo]
            const zona = zonaDe(r)
            return (
              <li key={r.id}>
                <button type="button" className="reporte-principal" onClick={() => abrir(r)} aria-label={`Ver el detalle: ${t.texto} en ${r.municipio ? titulo(r.municipio) : r.cod_divipola}`}>
                  <span className={`tipo-icono tono-${t.tono}`}><Icono nombre={t.icono} /></span>
                  <span className="reporte-tipo"><strong>{t.corto}</strong><small>{t.texto}</small></span>
                  <span className="reporte-lugar">
                    <strong>{r.municipio ? titulo(r.municipio) : r.cod_divipola}</strong>
                    <small>{zona ? titulo(zona.nombre) : 'Zona aproximada · 1 km'}</small>
                  </span>
                  <span className="reporte-texto">{r.descripcion ?? 'Sin descripción'} {r.simulado && <Simulado />}</span>
                  <span className="reporte-fecha"><strong>{dia.format(new Date(r.creado_en))}</strong><small>{hora.format(new Date(r.creado_en))}</small></span>
                  <Etiqueta tono={TONOS[r.estado]}>{ESTADOS[r.estado]}</Etiqueta>
                </button>
                <span className="reporte-acciones">
                  {SIGUIENTES[r.estado].map((s) => (
                    <button key={s.a} type="button" className={`btn btn-chico ${s.a === 'descartado' ? 'btn-secundario' : 'btn-primario'}`} onClick={() => abrir(r, s.a)}>
                      {s.a === 'descartado' ? <Icono nombre="papelera" /> : <Icono nombre="check" />} {s.texto}
                    </button>
                  ))}
                </span>
              </li>
            )
          })}
        </ul>

        {paginas > 1 && (
          <footer className="bandeja-paginas">
            <span>Mostrando {enPagina.length} de {numero.format(visibles.length)}</span>
            <div>
              <button type="button" className="btn btn-secundario btn-chico" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
              <button type="button" className="btn btn-secundario btn-chico" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
            </div>
          </footer>
        )}
      </section>

      <section className="franja-privacidad">
        <span><Icono nombre="personas" /></span>
        <div>
          <strong>Privacidad desde el diseño</strong>
          <p>Los reportes son anónimos, muestran zonas aproximadas y solo entran al análisis territorial después de ser verificados.</p>
        </div>
      </section>

      {reporteAbierto && (
        <CajonReporte
          reporte={reporteAbierto}
          zona={zonaDe(reporteAbierto) ? titulo(zonaDe(reporteAbierto)!.nombre) : null}
          destino={abierto!.destino}
          guardando={guardar.isPending}
          error={guardar.error?.message ?? null}
          alGuardar={(a, motivo) => guardar.mutate({ id: reporteAbierto.id, a, motivo })}
          alCerrar={() => setAbierto(null)}
        />
      )}
      {aviso && <p className="aviso-flotante" role="status"><Icono nombre="check" /> {aviso}</p>}
    </div>
  )
}
