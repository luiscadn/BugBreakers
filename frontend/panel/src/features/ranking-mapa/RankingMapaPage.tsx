// Mapa nacional de riesgo de dengue: MapLibre (mapa base) + deck.gl (datos), con el diseño del visor de DataBridge.
// Datos: GET /v1/mapa/nacional y public/geo/*.geojson. Guía: docs/mapa_nacional.md.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import * as maplibregl from 'maplibre-gl'
import type { StyleSpecification } from 'maplibre-gl'
import { MapboxOverlay } from '@deck.gl/mapbox'
import type { PickingInfo } from '@deck.gl/core'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  MINIMO_GRUPO,
  caja,
  municipiosDeRespaldo,
  nombreTitulo,
  useAgua,
  useCasosDemo,
  useCentros,
  useClima,
  useComunas,
  useDepartamentos,
  useMunicipiosGeo,
  useNacional,
  useSenales,
} from './datosMapa'
import { CAPAS_VISIBLES, capasDeck, type CapaVisible } from './capasDeck'
import {
  MODOS,
  RAMPA,
  RGB_NIVEL,
  csvMunicipios,
  indicadores,
  pintor as crearPintor,
  ranking as crearRanking,
  textoIrca,
  valorDe,
  type Modo,
  type Municipio,
} from './logica'
import { NIVELES, ORDEN_NIVELES } from './niveles'
import Simulado from '../../shared/ui/Simulado'

const ESTILO_ONLINE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
// Sin internet (o si CARTO no responde en 4 s): fondo plano; los polígonos del DANE dibujan el país.
const ESTILO_OFFLINE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': '#EEF3F1' } }],
}
const COLOMBIA = { center: [-73.6, 4.2] as [number, number], zoom: 4.7, pitch: 0, bearing: 0 }
const LIMITES: [[number, number], [number, number]] = [[-92, -9], [-58, 17]]
const ATRIBUCION = 'DANE (MGN 2025, Censo 2018) · INS SIVIGILA · OpenDengue · UNGRD · © OpenStreetMap'

const CAPAS_INICIALES: Record<CapaVisible, boolean> = {
  municipios: true, departamentos: true, columnas: false, calor: false, agua: false, centros: false, comunas: true,
}

const fmt = (n: number | null | undefined, d = 0) =>
  n == null ? '–' : n.toLocaleString('es-CO', { maximumFractionDigits: d, minimumFractionDigits: d })
const pct = (p: number | null | undefined) => (p == null ? 'sin predicción' : `${Math.round(p * 100)} %`)
const rgb = (c: number[]) => `rgb(${c.join(',')})`
const escapar = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

async function estiloBase(): Promise<string | StyleSpecification> {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 4000)
    const r = await fetch(ESTILO_ONLINE, { signal: ctrl.signal })
    clearTimeout(t)
    if (r.ok) return ESTILO_ONLINE
  } catch {
    /* sin internet */
  }
  return ESTILO_OFFLINE
}

type Paso = {
  titulo: string
  texto: () => string
  modo: Modo
  capas: Partial<Record<CapaVisible, boolean>>
  depto: string | null
  elegido: string | null
  vista?: { center: [number, number]; zoom: number; pitch: number; bearing: number }
}

export default function RankingMapaPage() {
  const [modoElegido, setModo] = useState<Modo>('riesgo')
  const [depto, setDepto] = useState<string | null>(null)
  const [elegido, setElegido] = useState<string | null>(null)
  const [comuna, setComuna] = useState<string | null>(null)
  const [capas, setCapas] = useState(CAPAS_INICIALES)
  const [paso, setPaso] = useState(-1)
  const [listo, setListo] = useState(false)

  const contenedor = useRef<HTMLDivElement>(null)
  const mapa = useRef<maplibregl.Map | null>(null)
  const overlay = useRef<MapboxOverlay | null>(null)

  const nacional = useNacional()
  const sinApi = nacional.isError || (nacional.isSuccess && nacional.data.municipios.length === 0)
  const respaldo = useCasosDemo(sinApi)
  const geoMun = useMunicipiosGeo()
  const geoDep = useDepartamentos()
  const comunasGeo = useComunas()
  const centros = useCentros()
  const agua = useAgua()
  const senales = useSenales()
  const clima = useClima(sinApi ? null : elegido)

  // --- Datos derivados ---
  const municipios = useMemo<Municipio[]>(() => {
    if (nacional.data?.municipios.length) return nacional.data.municipios
    if (sinApi && geoMun.data && respaldo.data) return municipiosDeRespaldo(geoMun.data, respaldo.data)
    return []
  }, [nacional.data, sinApi, geoMun.data, respaldo.data])
  const porCod = useMemo(() => Object.fromEntries(municipios.map((m) => [m.cod, m])), [municipios])
  const enAmbito = useMemo(() => (depto ? municipios.filter((m) => m.cod_dpto === depto) : municipios), [municipios, depto])

  const modos = useMemo<Modo[]>(() => {
    const hay = (f: (m: Municipio) => unknown) => municipios.some((m) => f(m) != null)
    const lista: Modo[] = []
    if (hay((m) => m.probabilidad)) lista.push('riesgo', 'comparado')
    if (hay((m) => m.casos_anio)) lista.push('casos_anio')
    if (hay((m) => m.casos_4s)) lista.push('casos_4s')
    if (hay((m) => m.incidencia_4s)) lista.push('incidencia_4s')
    if (hay((m) => m.anios_con_brote_5)) lista.push('anios_con_brote_5')
    return lista
  }, [municipios])
  const modo = modos.includes(modoElegido) ? modoElegido : (modos[0] ?? 'casos_anio')

  const pintor = useMemo(() => crearPintor(modo, enAmbito), [modo, enAmbito])
  const ranking = useMemo(() => crearRanking(enAmbito, modo), [enAmbito, modo])
  const centrosPorMunicipio = useMemo(() => {
    const c: Record<string, number> = {}
    for (const f of centros.data?.features ?? []) c[f.properties.cod_mpio] = (c[f.properties.cod_mpio] ?? 0) + 1
    return c
  }, [centros.data])
  const aguaPorMunicipio = useMemo(
    () => Object.fromEntries((agua.data?.features ?? []).map((f) => [f.properties.cod_mpio, f.properties])),
    [agua.data],
  )
  const kpi = useMemo(() => indicadores(enAmbito, centrosPorMunicipio, aguaPorMunicipio), [enAmbito, centrosPorMunicipio, aguaPorMunicipio])
  const comunasCiudad = useMemo(
    () => (elegido ? (comunasGeo.data?.features ?? []).filter((f) => f.properties.cod_mpio === elegido) : []),
    [comunasGeo.data, elegido],
  )
  const deptos = useMemo(
    () => (geoDep.data?.features ?? []).map((f) => f.properties).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [geoDep.data],
  )
  const nombreDepto = depto ? nombreTitulo(deptos.find((d) => d.cod_dpto === depto)?.nombre ?? depto) : 'Colombia'
  const m = elegido ? porCod[elegido] : undefined
  const comunaElegida = comunasCiudad.find((f) => f.properties.id === comuna)?.properties
  // Hacia abajo: 1.119 de 1.122 es 99 %, no "100 %".
  const pctAlto = kpi.municipios ? Math.floor((100 * kpi.enAlto) / kpi.municipios) : 0
  const r = nacional.data

  // --- Cámara ---
  const encuadrar = (g: GeoJSON.Geometry, pitch: number) => {
    const [o, s, e, n] = caja(g)
    mapa.current?.fitBounds([[o, s], [e, n]], { padding: 60, pitch, duration: 1200, maxZoom: 13.5 })
  }
  const irADepto = (cod: string | null, conCamara = true) => {
    setDepto(cod)
    setElegido(null)
    setComuna(null)
    if (!conCamara) return
    const f = geoDep.data?.features.find((x) => x.properties.cod_dpto === cod)
    if (f) encuadrar(f.geometry, 0)
    else mapa.current?.flyTo({ ...COLOMBIA, duration: 1200 })
  }
  const irAMunicipio = (cod: string | null, conCamara = true) => {
    setElegido(cod)
    setComuna(null)
    if (!cod) return
    setDepto(cod.slice(0, 2))
    if (!conCamara) return
    // Ciudades con comunas: al casco urbano, que es donde están las comunas (el municipio puede ser casi todo rural).
    const comunasDe = (comunasGeo.data?.features ?? []).filter((x) => x.properties.cod_mpio === cod)
    const f = geoMun.data?.features.find((x) => x.properties.cod_mpio === cod)
    if (comunasDe.length) encuadrar({ type: 'GeometryCollection', geometries: comunasDe.map((x) => x.geometry) }, 40)
    else if (f) encuadrar(f.geometry, 40)
  }

  // --- Mapa: se crea una vez; las capas se cambian con setProps ---
  useEffect(() => {
    let vivo = true
    let creado: maplibregl.Map | null = null
    estiloBase().then((style) => {
      if (!vivo || !contenedor.current) return
      creado = new maplibregl.Map({
        container: contenedor.current,
        style,
        ...COLOMBIA,
        maxBounds: LIMITES,
        attributionControl: { compact: true, customAttribution: ATRIBUCION },
      })
      creado.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
      creado.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')
      const ov = new MapboxOverlay({ interleaved: false, layers: [] })
      creado.addControl(ov)
      mapa.current = creado
      overlay.current = ov
      setListo(true)
    })
    return () => {
      vivo = false
      creado?.remove()
      mapa.current = null
      overlay.current = null
    }
  }, [])

  const tooltip = ({ object, layer }: PickingInfo): { html: string; className: string } | null => {
    if (!object || !layer) return null
    const o = object as { properties?: Record<string, unknown> } & Municipio
    let h = ''
    if (layer.id === 'municipios' || layer.id === 'columnas') {
      const cod = layer.id === 'columnas' ? o.cod : String(o.properties?.cod_mpio)
      const x = porCod[cod]
      if (!x) return null
      const nivel = pintor.nivel(x)
      const v = valorDe(x, modo)
      h = `<b>${escapar(nombreTitulo(x.nombre))}</b>${x.departamento ? ` · ${escapar(nombreTitulo(x.departamento))}` : ''}<br>
        ${MODOS[modo].boton}: <b>${nivel ? NIVELES[nivel].texto : ''}${
          modo === 'riesgo' || modo === 'comparado' ? ` (${pct(x.probabilidad)})` : v === undefined ? 'sin dato' : ` ${fmt(v, modo === 'incidencia_4s' ? 1 : 0)} ${MODOS[modo].unidad}`
        }</b><br>Casos ${r?.anio_casos ?? ''}: ${fmt(x.casos_anio)} · recientes: ${fmt(x.casos_4s)}${
          x.poblacion ? `<br>Población: ${fmt(x.poblacion)}` : ''}<br><small>Clic para ver la ficha</small>`
    } else if (layer.id === 'comunas') {
      const p = o.properties as { nombre: string; tipo: string; personas: number | null }
      h = `<b>${escapar(nombreTitulo(p.nombre))}</b> · ${escapar(p.tipo)}<br>${p.personas != null ? `${fmt(p.personas)} personas` : 'sin dato de población'}<br><small>Población expuesta, no riesgo</small>`
    } else if (layer.id === 'centros') {
      const p = o.properties as { nombre: string | null; tipo: string; urgencias: boolean }
      h = `<b>${escapar(p.nombre ?? 'Sin nombre en OSM')}</b><br>${p.tipo}${p.urgencias ? ' · con urgencias' : ''}`
    } else if (layer.id === 'agua') {
      const p = o.properties as { cod_mpio: string; eventos: number; personas: number; ultima: string }
      h = `<b>${escapar(nombreTitulo(porCod[p.cod_mpio]?.nombre ?? p.cod_mpio))}</b><br>${p.eventos} ${p.eventos === 1 ? 'inundación o creciente' : 'inundaciones o crecientes'} en 12 meses<br>Última: ${p.ultima}${p.personas ? ` · ${fmt(p.personas)} personas afectadas` : ''}`
    }
    return h ? { html: h, className: 'tip-mapa' } : null
  }

  useEffect(() => {
    if (!listo || !overlay.current || !geoMun.data || !geoDep.data) return
    overlay.current.setProps({
      layers: capasDeck({
        geoMun: geoMun.data, geoDep: geoDep.data, comunas: comunasCiudad, centros: centros.data, agua: agua.data,
        porCod, enAmbito, pintor, modo, depto, elegido, comuna, ranking, capas,
        alClicMunicipio: (cod) => irAMunicipio(cod),
        alClicComuna: (id) => setComuna((c) => (c === id ? null : id)),
      }),
      getTooltip: tooltip,
    })
    // irAMunicipio y tooltip se recrean en cada render; dependen de lo que ya está en la lista
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, geoMun.data, geoDep.data, comunasCiudad, centros.data, agua.data, porCod, enAmbito, pintor, modo, depto, elegido, comuna, ranking, capas])

  // --- Recorrido guiado: del problema a la decisión ---
  const casosPais = useMemo(() => municipios.reduce((s, x) => s + (x.casos_anio ?? 0), 0), [municipios])
  const altosPais = useMemo(() => municipios.filter((x) => x.nivel === 'alto').length, [municipios])
  const topValle = () =>
    crearRanking(municipios.filter((x) => x.cod_dpto === '76'), 'comparado', 3).map((x) => nombreTitulo(x.nombre)).join(', ')
  const PASOS: Paso[] = [
    {
      titulo: '1 · Dónde hubo dengue',
      texto: () =>
        `En ${r?.anio_casos ?? 2024} se notificaron ${fmt(casosPais)} casos de dengue en Colombia (SIVIGILA). La altura de cada columna muestra los casos del municipio: se concentran en el Valle, Antioquia, Santander y la costa.`,
      modo: 'casos_anio', capas: { municipios: true, departamentos: true, columnas: true }, depto: null, elegido: null,
      vista: { center: [-74.2, 5.2], zoom: 5.1, pitch: 50, bearing: -15 },
    },
    {
      titulo: '2 · Qué viene: riesgo de brote',
      texto: () =>
        `El Modelo A estima, para cada municipio, la probabilidad de un brote en 2 a 4 semanas con lluvia, temperatura, El Niño, calidad del agua e historia de casos. Hoy pone ${fmt(altosPais)} de ${fmt(municipios.length)} municipios en alto: con El Niño fuerte casi todo el país sube, y por eso el nivel solo no basta para decidir.`,
      modo: 'riesgo', capas: { municipios: true, departamentos: true }, depto: null, elegido: null,
      vista: { ...COLOMBIA },
    },
    {
      titulo: '3 · Por dónde empezar',
      texto: () =>
        `«Riesgo comparado» reparte la misma probabilidad en tercios dentro del departamento. En el Valle del Cauca van primero ${topValle() || 'los municipios en rojo'}. La mancha muestra dónde se concentran los casos recientes y los puntos azules, las inundaciones de los últimos 12 meses (agua quieta, criaderos).`,
      modo: 'comparado', capas: { municipios: true, departamentos: true, calor: true, agua: true }, depto: '76', elegido: null,
    },
    {
      titulo: '4 · Dentro de Tuluá',
      texto: () => {
        const t = porCod['76834']
        return `Tuluá: probabilidad de brote ${pct(t?.probabilidad)}, ${fmt(centrosPorMunicipio['76834'] ?? 0)} hospitales y clínicas en OpenStreetMap. Por debajo del municipio no hay riesgo predicho: las comunas muestran cuánta gente vive en cada una, para repartir brigadas. La lista priorizada se descarga en CSV desde el panel.`
      },
      modo: 'comparado', capas: { municipios: true, comunas: true, centros: true, agua: true }, depto: '76', elegido: '76834',
    },
  ]
  const irPaso = (i: number) => {
    const P = PASOS[i]
    setPaso(i)
    setModo(P.modo)
    setCapas({ ...Object.fromEntries(Object.keys(CAPAS_INICIALES).map((k) => [k, false])), ...P.capas } as Record<CapaVisible, boolean>)
    if (P.elegido) irAMunicipio(P.elegido)
    else irADepto(P.depto, !P.vista)
    if (P.vista) mapa.current?.flyTo({ ...P.vista, duration: 1600 })
  }

  const descargar = () => {
    const blob = new Blob([csvMunicipios(enAmbito, modo)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `prioridad_dengue_${depto ? nombreDepto.toLowerCase().replace(/\s+/g, '_') : 'colombia'}_${modo}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const restablecer = () => {
    setPaso(-1)
    setModo('riesgo')
    setCapas(CAPAS_INICIALES)
    irADepto(null)
  }
  // Escape deshace un paso: cierra el recorrido, la comuna, la ficha del municipio o vuelve al país.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (paso >= 0) setPaso(-1)
      else if (comuna) setComuna(null)
      else if (elegido) setElegido(null)
      else if (depto) irADepto(null)
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
    // irADepto se recrea en cada render y solo usa lo que ya está en la lista
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, comuna, elegido, depto])

  const error = geoMun.error ?? geoDep.error ?? (sinApi ? respaldo.error : null)
  const hayCambios = depto !== null || elegido !== null || modo !== (modos[0] ?? modo) ||
    (Object.keys(CAPAS_INICIALES) as CapaVisible[]).some((c) => capas[c] !== CAPAS_INICIALES[c])
  const cargando = !municipios.length && !error
  const senalComuna = comuna ? senales.data?.comunas[comuna] : undefined
  const casosHasta = r?.casos_hasta ? `semanas ${r.casos_hasta.semana - r.casos_hasta.semanas + 1} a ${r.casos_hasta.semana} de ${r.casos_hasta.anio}` : (respaldo.data?.semanas_4s ?? '')
  const aguaElegido = elegido ? aguaPorMunicipio[elegido] : undefined

  return (
    <section className="visor">
      <aside className="visor-lado" aria-label="Controles del mapa">
        <h1>Riesgo de dengue en Colombia</h1>
        <p className="sub">
          {r?.semana ? <>Predicción de la semana {r.semana} de {r.anio} · Modelo {r.version_modelo} · {r.fecha_dato}</> : 'Casos notificados por municipio'}
          {r?.simulado && <> <Simulado /></>}
        </p>

        {sinApi && (
          <p className="aviso">
            <strong>Sin conexión con la API:</strong> se muestran los casos de {respaldo.data?.anio ?? 2024} guardados en el panel (SIVIGILA). No es el riesgo predicho.
          </p>
        )}
        {!sinApi && modo === 'riesgo' && pctAlto > 80 && (
          <p className="aviso">
            El modelo pone el {fmt(pctAlto)} % de estos municipios en alto, así que el nivel solo no ayuda a decidir.{' '}
            <button type="button" className="enlace" onClick={() => setModo('comparado')}>Ver riesgo comparado</button>
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            No se pudo cargar el mapa ({error.message}). Revisa tu conexión y recarga la página.
          </p>
        )}

        <button type="button" className="boton-tour" onClick={() => irPaso(0)}>▶ Recorrido guiado (4 pasos)</button>
        <details className="ayuda">
          <summary>¿Cómo leer este mapa?</summary>
          <ul>
            <li><strong>Color:</strong> elige abajo qué dato pinta cada municipio. La leyenda del mapa dice qué significa.</li>
            <li><strong>Clic en un municipio:</strong> abre su ficha con casos, población, agua y clima.</li>
            <li><strong>Lista de prioridad:</strong> ordena los municipios visibles; pulsa uno para ir a él.</li>
            <li><strong>Para volver:</strong> usa «← Colombia», la tecla Esc o «Restablecer vista».</li>
          </ul>
        </details>

        <label className="campo">
          Departamento
          <select value={depto ?? ''} onChange={(e) => irADepto(e.target.value || null)}>
            <option value="">Todo el país</option>
            {deptos.map((d) => <option key={d.cod_dpto} value={d.cod_dpto}>{nombreTitulo(d.nombre)}</option>)}
          </select>
        </label>
        {(depto || elegido) && (
          <p className="migas">
            <button type="button" onClick={() => irADepto(null)}>← Colombia</button>
            {depto && <> / <button type="button" onClick={() => irADepto(depto)}>{nombreDepto}</button></>}
            {m && <> / <strong>{nombreTitulo(m.nombre)}</strong></>}
          </p>
        )}

        <h2>{nombreDepto} {cargando && <small>· cargando…</small>}</h2>
        <div className="kpis">
          <div className="kpi"><b>{fmt(kpi.municipios)}</b><small>municipios</small></div>
          {!sinApi && <div className="kpi alto"><b>{fmt(kpi.enAlto)}</b><small>en riesgo alto ({fmt(pctAlto)} %)</small></div>}
          {!sinApi && <div className="kpi"><b>{fmt(kpi.poblacionEnAlto)}</b><small>personas en municipios en alto</small></div>}
          <div className="kpi alto"><b>{fmt(kpi.casosAnio)}</b><small>casos en {r?.anio_casos ?? respaldo.data?.anio ?? ''}</small></div>
          <div className="kpi"><b>{fmt(kpi.casos4s)}</b><small>casos recientes ({casosHasta})</small></div>
          <div className="kpi"><b>{fmt(kpi.conInundacion)}</b><small>municipios con inundación en 12 meses</small></div>
          <div className="kpi"><b>{fmt(kpi.centros)}</b><small>hospitales y clínicas</small></div>
          {!sinApi && <div className="kpi"><b>{fmt(kpi.senales)}</b><small>señales de la app en 7 días {r?.senales_simuladas && <Simulado />}</small></div>}
        </div>

        {hayCambios && (
          <button type="button" className="boton-sec" onClick={restablecer}>Restablecer vista</button>
        )}

        <h2>Color del mapa</h2>
        <div className="segmento" role="group" aria-label="Dato que colorea el mapa">
          {modos.map((x) => (
            <button key={x} type="button" aria-pressed={x === modo} onClick={() => setModo(x)}>{MODOS[x].boton}</button>
          ))}
        </div>

        <h2>Capas</h2>
        <div className="capas-lista">
          {(Object.keys(CAPAS_VISIBLES) as CapaVisible[]).map((c) => (
            <label key={c} className="check">
              <input type="checkbox" checked={capas[c]} onChange={(e) => setCapas({ ...capas, [c]: e.target.checked })} />
              {CAPAS_VISIBLES[c]}
              {c === 'comunas' && !comunasCiudad.length && <small> (al elegir una de las 53 ciudades)</small>}
            </label>
          ))}
        </div>

        {m && (
          <div className="ficha">
            <button type="button" className="cerrar" onClick={() => irAMunicipio(null)} aria-label="Cerrar la ficha del municipio">✕</button>
            <h2>{nombreTitulo(m.nombre)}</h2>
            <p className="sub">{m.departamento && `${nombreTitulo(m.departamento)} · `}Código DANE {m.cod}</p>
            {!sinApi && (
              <p>
                Riesgo de brote: <strong className="nivel" style={{ background: rgb(RGB_NIVEL[m.nivel]) }}>{m.nivel === 'sin_datos' ? 'Sin predicción' : NIVELES[m.nivel].texto}</strong>{' '}
                {m.probabilidad != null && <>· {pct(m.probabilidad)} de probabilidad</>}
                {r?.simulado && <> <Simulado /></>}
              </p>
            )}
            {modo === 'comparado' && pintor.nivel(m) && (
              <p>Comparado en {nombreDepto}: <strong>{NIVELES[pintor.nivel(m)!].texto}</strong></p>
            )}
            <dl className="datos">
              <dt>Casos {r?.anio_casos ?? respaldo.data?.anio}</dt><dd>{fmt(m.casos_anio)}</dd>
              <dt>Casos recientes</dt><dd>{fmt(m.casos_4s)} <small>({casosHasta})</small></dd>
              {m.incidencia_4s != null && <><dt>Por 100 mil habitantes</dt><dd>{fmt(m.incidencia_4s, 1)}</dd></>}
              {m.anios_con_brote_5 != null && <><dt>Años con brote</dt><dd>{m.anios_con_brote_5} de los últimos 5</dd></>}
              {m.poblacion != null && <><dt>Población</dt><dd>{fmt(m.poblacion)} <small>({fmt((m.pct_urbano ?? 0) * 100)} % urbana)</small></dd></>}
              {m.altitud_m != null && <><dt>Altitud</dt><dd>{fmt(m.altitud_m)} m</dd></>}
              {!sinApi && <><dt>Calidad del agua</dt><dd>{m.irca != null ? `${fmt(m.irca, 1)} · ${textoIrca(m.irca)}` : 'sin dato'}</dd></>}
              <dt>Inundaciones</dt><dd>{aguaElegido ? `${aguaElegido.eventos} en 12 meses (última ${aguaElegido.ultima})` : 'ninguna registrada en 12 meses'}</dd>
              <dt>Hospitales y clínicas</dt><dd>{fmt(centrosPorMunicipio[m.cod] ?? 0)} <small>(OpenStreetMap)</small></dd>
              {!sinApi && <><dt>Señales de la app (7 días)</dt><dd>{m.senales_7d == null ? `pocos datos (menos de ${MINIMO_GRUPO})` : <>{fmt(m.senales_7d)} {r?.senales_simuladas && <Simulado />}</>}</dd></>}
              {!sinApi && (
                <>
                  <dt>Clima (2 semanas)</dt>
                  <dd>
                    {clima.isPending ? 'consultando NASA POWER…' : clima.data
                      ? `${fmt(clima.data.lluvia_2s)} mm de lluvia (percentil ${fmt(clima.data.percentiles.lluvia_2s)}), ${fmt(clima.data.temp_2s, 1)} °C (percentil ${fmt(clima.data.percentiles.temp_2s)})`
                      : 'no disponible'}
                  </dd>
                </>
              )}
            </dl>
            {comunasCiudad.length > 0 && <p className="pista">Tiene {comunasCiudad.length} comunas o localidades en el mapa: haz clic en una para ver su población.</p>}
            <p><Link to={`/municipio/${m.cod}`}>Ver la serie del municipio →</Link></p>
          </div>
        )}

        {comunaElegida && (
          <div className="ficha">
            <button type="button" className="cerrar" onClick={() => setComuna(null)} aria-label="Cerrar la ficha de la comuna">✕</button>
            <h2>{nombreTitulo(comunaElegida.nombre)}</h2>
            <p className="sub">{comunaElegida.tipo} de {m && nombreTitulo(m.nombre)}</p>
            <dl className="datos">
              <dt>Población</dt><dd>{comunaElegida.personas != null ? `${fmt(comunaElegida.personas)} personas` : 'sin dato'} <small>(Censo 2018)</small></dd>
              {comunaElegida.viviendas != null && <><dt>Viviendas</dt><dd>{fmt(comunaElegida.viviendas)}</dd></>}
              {comunaElegida.densidad_km2 != null && <><dt>Densidad</dt><dd>{fmt(comunaElegida.densidad_km2)} personas por km²</dd></>}
              <dt>Señales de la app (7 días)</dt>
              <dd>
                {senalComuna && senalComuna.reportes_7d + senalComuna.tests_7d >= MINIMO_GRUPO
                  ? <>{fmt(senalComuna.reportes_7d)} reportes y {fmt(senalComuna.tests_7d)} cuestionarios <Simulado /></>
                  : `pocos datos (menos de ${MINIMO_GRUPO})`}
              </dd>
            </dl>
            <p className="pista">No hay riesgo predicho por comuna: el riesgo se estima por municipio.</p>
          </div>
        )}

        {!m && !cargando && <p className="pista">Haz clic en un municipio del mapa o de la lista para ver su ficha.</p>}

        <h2>Prioridad · {MODOS[modo].boton.toLocaleLowerCase('es')}</h2>
        {ranking.length === 0 ? (
          <p className="pista">{cargando ? 'Cargando…' : 'Ningún municipio tiene dato en este color.'}</p>
        ) : (
          <ol className="ranking-visor">
            {ranking.map((x) => {
              const v = valorDe(x, modo)!
              const nivel = pintor.nivel(x)
              return (
                <li key={x.cod}>
                  <button type="button" aria-current={x.cod === elegido} onClick={() => irAMunicipio(x.cod === elegido ? null : x.cod)}>
                    <span className="punto" style={{ background: rgb(pintor.color(x)) }} />
                    <span className="nombre">{nombreTitulo(x.nombre)}{!depto && <small> · {nombreTitulo(x.departamento)}</small>}</span>
                    <span className="cifra">
                      {modo === 'riesgo' || modo === 'comparado' ? pct(v) : fmt(v, modo === 'incidencia_4s' ? 1 : 0)}
                      {nivel && <small> {NIVELES[nivel].texto}</small>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        )}
        <button type="button" className="boton-sec" onClick={descargar} disabled={!enAmbito.length}>
          Descargar lista de {nombreDepto} (CSV)
        </button>

        <p className="fuentes">
          El riesgo es una estimación con datos públicos, no una declaración oficial de brote. Por debajo del municipio
          solo hay población expuesta, no casos. Fuentes: SIVIGILA (INS) y OpenDengue, NASA POWER, IRCA (INS), UNGRD,
          DANE (MGN 2025 y Censo 2018), OpenStreetMap (ODbL).
        </p>
      </aside>

      <div className="visor-mapa">
        <div ref={contenedor} className="lienzo" />
        {(cargando || !listo) && !error && <div className="cargando-mapa" role="status">Cargando el mapa…</div>}
        <div className="leyenda-mapa" role="region" aria-label="Leyenda del mapa">
          <b>{MODOS[modo].titulo}</b>
          {modo === 'riesgo' || modo === 'comparado' ? (
            <div className="filas">
              {ORDEN_NIVELES.map((n) => (
                <span key={n}><i style={{ background: rgb(RGB_NIVEL[n]) }} />{n === 'sin_datos' ? 'Sin predicción' : NIVELES[n].texto}</span>
              ))}
            </div>
          ) : (
            <>
              <div className="rampa" style={{ background: `linear-gradient(90deg, ${RAMPA.map(rgb).join(',')})` }} />
              <div className="extremos"><span>menos</span><span>{modo === 'anios_con_brote_5' ? '0 a 5 años' : 'por posición entre los visibles'}</span><span>más</span></div>
              <span><i style={{ background: rgb(RGB_NIVEL.sin_datos) }} />sin dato</span>
            </>
          )}
          {capas.columnas && <small>Altura de la columna: casos del año (raíz cuadrada)</small>}
          {capas.calor && <small>Mancha: concentración de casos recientes</small>}
          {capas.agua && <span><i className="circ" style={{ background: 'rgb(37,99,200)' }} />Inundación o creciente ({agua.data?.desde} a {agua.data?.hasta})</span>}
          {capas.centros && <span><i className="circ" style={{ background: 'rgb(123,75,160)' }} />Hospital o clínica</span>}
          {capas.comunas && comunasCiudad.length > 0 && <small>Comunas: personas (Censo 2018), de menos a más</small>}
        </div>

        {paso >= 0 && (
          <div className="tour" role="dialog" aria-label="Recorrido guiado">
            <div className="tour-cab"><b>{PASOS[paso].titulo}</b><span>{paso + 1}/{PASOS.length}</span></div>
            <p>{PASOS[paso].texto()}</p>
            <div className="tour-botones">
              <button type="button" onClick={() => setPaso(-1)}>Cerrar</button>
              <button type="button" disabled={paso === 0} onClick={() => irPaso(paso - 1)}>Anterior</button>
              <button type="button" className="prim" onClick={() => (paso < PASOS.length - 1 ? irPaso(paso + 1) : setPaso(-1))}>
                {paso < PASOS.length - 1 ? 'Siguiente' : 'Terminar'}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
