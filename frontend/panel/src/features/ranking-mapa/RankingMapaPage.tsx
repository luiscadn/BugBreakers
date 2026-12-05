// Mapa nacional de dengue: MapLibre (mapa base) + deck.gl (datos), con el diseño del visor de DataBridge.
// Dos versiones del mapa que no se mezclan: "Datos reales" (casos notificados) y "Predicción del modelo".
// Datos: GET /v1/mapa/nacional y public/geo/*.geojson. Guía: docs/mapa_nacional.md.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import * as maplibregl from 'maplibre-gl'
import '../../shared/maplibreWorker'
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
import { CAPAS_SOLO_REAL, CAPAS_VISIBLES, capasDeck, type CapaVisible } from './capasDeck'
import {
  CANAL_ENDEMICO,
  MODOS,
  RAMPA,
  RGB_NIVEL,
  VISTAS,
  csvMunicipios,
  filasMunicipios,
  esPropio,
  fiabilidad,
  indicadores,
  municipiosPropios,
  pintor as crearPintor,
  ranking as crearRanking,
  textoIrca,
  valorDe,
  type Modo,
  type Municipio,
  type Vista,
} from './logica'
import { NIVELES, ORDEN_NIVELES } from './niveles'
import Simulado from '../../shared/ui/Simulado'
import { useSesion } from '../../shared/sesion'
import { descargarXlsx } from '../../shared/xlsx'

// En «Riesgo comparado» el color es la posición en tercios, no el nivel del modelo.
const TERCIO: Record<string, string> = { alto: 'alto', medio: 'medio', bajo: 'bajo' }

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
const coma = (x: number | undefined) => (x == null ? '–' : x.toFixed(2).replace('.', ','))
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
  vista: Vista
  modo: Modo
  capas: Partial<Record<CapaVisible, boolean>>
  depto: string | null
  elegido: string | null
  vistaCamara?: { center: [number, number]; zoom: number; pitch: number; bearing: number }
}

export default function RankingMapaPage() {
  const [vistaElegida, setVista] = useState<Vista>('real')
  const [modos, setModos] = useState<Record<Vista, Modo | null>>({ real: 'casos_anio', modelo: null })
  const [depto, setDepto] = useState<string | null>(null)
  const [elegido, setElegido] = useState<string | null>(null)
  const [comuna, setComuna] = useState<string | null>(null)
  const [capas, setCapas] = useState(CAPAS_INICIALES)
  const [paso, setPaso] = useState(-1)
  const [listo, setListo] = useState(false)

  const contenedor = useRef<HTMLDivElement>(null)
  const mapa = useRef<maplibregl.Map | null>(null)
  const overlay = useRef<MapboxOverlay | null>(null)

  const { sesion } = useSesion()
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
  const r = nacional.data
  const municipios = useMemo<Municipio[]>(() => {
    if (r?.municipios.length) return r.municipios
    if (sinApi && geoMun.data && respaldo.data) return municipiosDeRespaldo(geoMun.data, respaldo.data)
    return []
  }, [r, sinApi, geoMun.data, respaldo.data])
  const hayModelo = municipios.some((m) => m.modelo.probabilidad != null)
  const vista: Vista = hayModelo ? vistaElegida : 'real'
  const modosVista = useMemo(
    () => VISTAS[vista].modos.filter((x) => municipios.some((m) => valorDe(m, x) !== undefined)),
    [vista, municipios],
  )
  // Si el modelo pone casi todo en alto, el nivel pinta el mapa de un solo color: la predicción abre en «Riesgo
  // comparado» (tercios). `modelo: null` = nadie eligió todavía; lo que elija la persona se respeta.
  const muchosAltos = useMemo(() => {
    const propias = municipiosPropios(sesion)
    const con = municipios.filter((x) => esPropio(x.cod, propias) && x.modelo.nivel !== 'sin_datos')
    return con.length > 0 && con.filter((x) => x.modelo.nivel === 'alto').length / con.length > 0.8
  }, [municipios, sesion])
  const pedido = modos[vista] ?? (muchosAltos ? 'comparado' : 'riesgo')
  const modo = modosVista.includes(pedido) ? pedido : (modosVista[0] ?? VISTAS[vista].modos[0])
  const elegirModo = (x: Modo) => setModos((s) => ({ ...s, [vista]: x }))

  const porCod = useMemo(() => Object.fromEntries(municipios.map((m) => [m.cod, m])), [municipios])
  // Una entidad ve a detalle solo sus municipios; los demás quedan en gris y fuera del ranking, los indicadores
  // y el CSV. En los pasos 1 y 2 del recorrido se ve el país entero (casos notificados: datos abiertos).
  const propiosSesion = useMemo(() => municipiosPropios(sesion), [sesion])
  const propios = paso === 0 || paso === 1 ? null : propiosSesion
  const mios = useMemo(() => municipios.filter((x) => esPropio(x.cod, propios)), [municipios, propios])
  const enAmbito = useMemo(() => (depto ? mios.filter((m) => m.cod_dpto === depto) : mios), [mios, depto])
  // Una entidad tiene 1 a 3 municipios: una escala calculada solo con ellos los deja casi de un solo color. Se pintan
  // con la escala del país, así el color significa lo mismo para todos; el administrador sigue con la del ámbito.
  const pintor = useMemo(() => crearPintor(modo, propiosSesion ? municipios : enAmbito), [modo, propiosSesion, municipios, enAmbito])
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
    () => (geoDep.data?.features ?? []).map((f) => f.properties)
      .filter((d) => !propiosSesion || [...propiosSesion].some((c) => c.startsWith(d.cod_dpto)))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [geoDep.data, propiosSesion],
  )
  // Opciones del selector «Municipio»: una entidad ve siempre todos los suyos, para saltar entre ellos aunque estén
  // en otro departamento; el administrador, los del departamento elegido.
  const opcionesMunicipio = useMemo(
    () => [...(propiosSesion || !depto ? mios : mios.filter((x) => x.cod_dpto === depto))]
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [mios, depto, propiosSesion],
  )
  const variosDeptos = new Set(opcionesMunicipio.map((x) => x.cod_dpto)).size > 1
  const fiable = useMemo(() => fiabilidad(r?.modelo.metricas_test), [r])
  const nombreDeDepto = (cod: string) =>
    nombreTitulo(geoDep.data?.features.find((f) => f.properties.cod_dpto === cod)?.properties.nombre ?? cod)
  const nombreDepto = depto ? nombreDeDepto(depto) : propios ? 'Mis municipios' : 'Colombia'
  const m = elegido ? porCod[elegido] : undefined
  const comunaElegida = comunasCiudad.find((f) => f.properties.id === comuna)?.properties
  const capasDisponibles = (Object.keys(CAPAS_VISIBLES) as CapaVisible[]).filter((c) => vista === 'real' || !CAPAS_SOLO_REAL.includes(c))

  const hasta = r?.observado.casos_hasta
  const casosHasta = hasta ? `semanas ${hasta.semana - hasta.semanas + 1} a ${hasta.semana} de ${hasta.anio}` : (respaldo.data?.semanas_4s ?? '')
  const anioCasos = r?.observado.anio_casos ?? respaldo.data?.anio
  const sello =
    vista === 'real'
      ? `${VISTAS.real.sello}${hasta ? ` · hasta la semana ${hasta.semana} de ${hasta.anio}` : ''}`
      : `${VISTAS.modelo.sello} · semana ${r?.modelo.semana ?? '–'} de ${r?.modelo.anio ?? '–'}`

  // --- Cámara ---
  const encuadrar = (g: GeoJSON.Geometry, pitch: number, maxZoom = 13.5) => {
    const [o, s, e, n] = caja(g)
    mapa.current?.fitBounds([[o, s], [e, n]], { padding: 60, pitch, duration: 1200, maxZoom })
  }
  // Una entidad vuelve a sus municipios, no al país.
  const encuadrarPropios = () => {
    const mias = (geoMun.data?.features ?? []).filter((x) => propiosSesion?.has(x.properties.cod_mpio))
    if (mias.length) encuadrar({ type: 'GeometryCollection', geometries: mias.map((x) => x.geometry) }, 0, 9)
    else mapa.current?.flyTo({ ...COLOMBIA, duration: 1200 })
  }
  const irADepto = (cod: string | null, conCamara = true) => {
    setDepto(cod)
    setElegido(null)
    setComuna(null)
    if (!conCamara) return
    const f = geoDep.data?.features.find((x) => x.properties.cod_dpto === cod)
    if (f) encuadrar(f.geometry, 0)
    else encuadrarPropios()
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
      // Mismo blindaje que el mapa de reportes: si las teselas de CARTO fallan tres veces, fondo plano (municipios y
      // departamentos los dibuja deck.gl, así que el mapa sigue completo); si se pierde el contexto WebGL, se repinta al volver.
      const m = creado
      let fallas = 0
      m.on('error', (ev) => {
        const fuente = (ev as unknown as { sourceId?: string }).sourceId
        if (fuente && ++fallas === 3) m.setStyle(ESTILO_OFFLINE)
      })
      m.on('webglcontextrestored', () => m.triggerRepaint())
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

  // Al abrir el mapa, una entidad ve todos sus municipios a la vez (con los vecinos en gris de contexto) y luego entra
  // a cada uno con el selector «Municipio». Entrar directo a uno lo llenaba de un solo color y parecía vacío.
  const encuadreInicial = useRef(false)
  useEffect(() => {
    if (!listo || !geoMun.data || !propiosSesion || !mios.length || encuadreInicial.current) return
    encuadreInicial.current = true
    encuadrarPropios()
    // encuadrarPropios se recrea en cada render; solo usa lo que ya está en la lista
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, geoMun.data, propiosSesion, mios])

  // Tooltip: muestra solo lo de la vista activa, más el contexto del territorio.
  const tooltip = ({ object, layer }: PickingInfo): { html: string; className: string } | null => {
    if (!object || !layer) return null
    const o = object as { properties?: Record<string, unknown> } & Municipio
    let h = ''
    if (layer.id === 'municipios' || layer.id === 'columnas') {
      const x = porCod[layer.id === 'columnas' ? o.cod : String(o.properties?.cod_mpio)]
      if (!x || !esPropio(x.cod, propios)) return null
      const titulo = `<b>${escapar(nombreTitulo(x.nombre))}</b>${x.departamento ? ` · ${escapar(nombreTitulo(x.departamento))}` : ''}`
      if (vista === 'real') {
        const v = valorDe(x, modo)
        h = `${titulo}<br><span class="etq-real">Dato real</span> ${MODOS[modo].boton}: <b>${v === undefined ? 'sin dato' : `${fmt(v, modo === 'incidencia_4s' ? 1 : 0)} ${MODOS[modo].unidad}`}</b>
          <br>Casos ${anioCasos ?? ''}: ${fmt(x.observado.casos_anio)} · recientes: ${fmt(x.observado.casos_4s)}`
      } else {
        const nivel = pintor.nivel(x)
        h = `${titulo}<br><span class="etq-modelo">Estimación</span> ${MODOS[modo].boton}: <b>${nivel ? NIVELES[nivel].texto : ''} (${pct(x.modelo.probabilidad)})</b>
          <br>Probabilidad de brote en 2 a 4 semanas`
      }
      h += `${x.contexto.poblacion ? `<br>Población: ${fmt(x.contexto.poblacion)}` : ''}<br><small>Clic para ver la ficha</small>`
    } else if (layer.id === 'comunas') {
      const p = o.properties as { nombre: string; tipo: string; personas: number | null }
      h = `<b>${escapar(nombreTitulo(p.nombre))}</b> · ${escapar(p.tipo)}<br>${p.personas != null ? `${fmt(p.personas)} personas` : 'sin dato de población'}<br><small>Población expuesta, no casos ni riesgo</small>`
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
        porCod, enAmbito, pintor, modo, vista, depto, elegido, comuna, ranking, capas, propios,
        alClicMunicipio: (cod) => irAMunicipio(cod),
        alClicComuna: (id) => setComuna((c) => (c === id ? null : id)),
      }),
      getTooltip: tooltip,
    })
    // irAMunicipio y tooltip se recrean en cada render; dependen de lo que ya está en la lista
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, geoMun.data, geoDep.data, comunasCiudad, centros.data, agua.data, porCod, enAmbito, pintor, modo, vista, depto, elegido, comuna, ranking, capas, propios])

  // --- Recorrido guiado: de lo que pasó (real) a lo que estima el modelo ---
  const casosPais = useMemo(() => municipios.reduce((s, x) => s + (x.observado.casos_anio ?? 0), 0), [municipios])
  const sobreCanalPais = useMemo(() => municipios.filter((x) => (x.observado.semanas_sobre_canal_4s ?? 0) > 0).length, [municipios])
  const altosPais = useMemo(() => municipios.filter((x) => x.modelo.nivel === 'alto').length, [municipios])
  const conPrediccion = useMemo(() => municipios.filter((x) => x.modelo.nivel !== 'sin_datos').length, [municipios])
  // Semanas que predice la emisión (t+2 a t+4); shortcut: no maneja años de 53 semanas, basta para el rótulo.
  const horizonte = r?.modelo.semana ? `predice las semanas ${(r.modelo.semana + 1) % 52 + 1} a ${(r.modelo.semana + 3) % 52 + 1}` : ''
  // Pasos 3 y 4: el administrador va a Valle y Tuluá; una entidad, a su municipio de mayor probabilidad.
  const misTodos = propiosSesion ? municipios.filter((x) => propiosSesion.has(x.cod)) : []
  const munTour = propiosSesion ? (crearRanking(misTodos, 'comparado', 1)[0]?.cod ?? [...propiosSesion][0]) : '76834'
  const deptoTour = munTour.slice(0, 2)
  const comunasTour = (comunasGeo.data?.features ?? []).some((f) => f.properties.cod_mpio === munTour)
  const topDepto = () =>
    crearRanking((propiosSesion ? misTodos : municipios).filter((x) => x.cod_dpto === deptoTour), 'comparado', 3)
      .map((x) => nombreTitulo(x.nombre)).join(', ')
  const PASOS: Paso[] = [
    {
      titulo: '1 · Datos reales: dónde hubo dengue',
      texto: () =>
        `En ${anioCasos ?? 2024} se notificaron ${fmt(casosPais)} casos de dengue en Colombia (SIVIGILA). Cada columna es un municipio y su altura, los casos del año. Esta vista solo muestra casos notificados, sin ninguna estimación.`,
      vista: 'real', modo: 'casos_anio', capas: { municipios: true, departamentos: true, columnas: true }, depto: null, elegido: null,
      vistaCamara: { center: [-74.2, 5.2], zoom: 5.1, pitch: 50, bearing: -15 },
    },
    {
      titulo: '2 · Datos reales: el método de hoy',
      texto: () =>
        `Hoy se declara brote cuando los casos superan el canal endémico. En las últimas 4 semanas publicadas (${casosHasta}), ${fmt(sobreCanalPais)} municipios lo superaron. Ese aviso llega cuando el brote ya empezó: no da tiempo para prevenir.`,
      vista: 'real', modo: 'semanas_sobre_canal_4s', capas: { municipios: true, departamentos: true }, depto: null, elegido: null,
      vistaCamara: { ...COLOMBIA },
    },
    {
      titulo: '3 · Predicción: qué estima el modelo',
      texto: () =>
        fiable.fiable
          ? `El Modelo A${r?.modelo.conectado ? ' conectado' : ''} estima la probabilidad de brote en 2 a 4 semanas. ${r?.modelo.conectado ? `Con los casos publicados hasta la semana ${r.modelo.semana} de ${r.modelo.anio}, pone ${fmt(altosPais)} de ${fmt(conPrediccion)} municipios en alto (${horizonte}).` : `Pone ${fmt(altosPais)} de ${fmt(conPrediccion)} municipios en alto.`} En la prueba 2023–2024 superó al canal endémico (F1 ${coma(r?.modelo.metricas_test.F1)} frente a ${coma(CANAL_ENDEMICO.F1)}): avisa antes de que el brote empiece. En ${propiosSesion ? `tus municipios de ${nombreDeDepto(deptoTour)}` : nombreDeDepto(deptoTour)} van primero ${topDepto() || 'los municipios en rojo'}.`
          : `El Modelo A estima la probabilidad de brote en 2 a 4 semanas. Hoy pone ${fmt(altosPais)} de ${fmt(municipios.length)} municipios en alto, y en la prueba 2023–2024 no le ganó al canal endémico (F1 ${coma(r?.modelo.metricas_test.F1)} frente a ${coma(CANAL_ENDEMICO.F1)}). Por eso se usa para ordenar, no para declarar: «Riesgo comparado» reparte la probabilidad en tercios. En ${propiosSesion ? `tus municipios de ${nombreDeDepto(deptoTour)}` : nombreDeDepto(deptoTour)} van primero ${topDepto() || 'los municipios en rojo'}.`,
      vista: 'modelo', modo: fiable.fiable ? 'riesgo' : 'comparado', capas: { municipios: true, departamentos: true, agua: true }, depto: deptoTour, elegido: null,
    },
    {
      titulo: `4 · Dentro de ${nombreTitulo(porCod[munTour]?.nombre ?? munTour)}`,
      texto: () => {
        const t = porCod[munTour]
        const estimado = t?.modelo.probabilidad != null ? `el modelo estima ${pct(t.modelo.probabilidad)} de probabilidad de brote` : 'el modelo no tiene predicción para este municipio'
        return `${nombreTitulo(t?.nombre ?? munTour)}: ${estimado}; hay ${fmt(centrosPorMunicipio[munTour] ?? 0)} hospitales y clínicas en OpenStreetMap. Por debajo del municipio no hay casos ni predicción${comunasTour ? ': las comunas muestran cuánta gente vive en cada una, para repartir brigadas' : ''}.`
      },
      vista: 'modelo', modo: fiable.fiable ? 'riesgo' : 'comparado', capas: { municipios: true, comunas: true, centros: true, agua: true }, depto: deptoTour, elegido: munTour,
    },
  ]
  const irPaso = (i: number) => {
    const P = PASOS[i]
    setPaso(i)
    setVista(P.vista)
    setModos((s) => ({ ...s, [P.vista]: P.modo }))
    setCapas({ ...Object.fromEntries(Object.keys(CAPAS_INICIALES).map((k) => [k, false])), ...P.capas } as Record<CapaVisible, boolean>)
    if (P.elegido) irAMunicipio(P.elegido)
    else irADepto(P.depto, !P.vistaCamara)
    if (P.vistaCamara) mapa.current?.flyTo({ ...P.vistaCamara, duration: 1600 })
  }

  const nombreArchivo = `dengue_${depto || propios ? nombreDepto.toLowerCase().replace(/\s+/g, '_') : 'colombia'}_${vista}_${modo}`
  const descargar = () => {
    const blob = new Blob([csvMunicipios(enAmbito, modo)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${nombreArchivo}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const descargarExcel = () => descargarXlsx(`${nombreArchivo}.xlsx`, filasMunicipios(enAmbito, modo), nombreDepto)

  const restablecer = () => {
    setPaso(-1)
    setVista('real')
    setModos({ real: 'casos_anio', modelo: null })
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
  const hayCambios = depto !== null || elegido !== null || vistaElegida !== 'real' ||
    modos.real !== 'casos_anio' || modos.modelo !== null ||
    (Object.keys(CAPAS_INICIALES) as CapaVisible[]).some((c) => capas[c] !== CAPAS_INICIALES[c])
  const cargando = !municipios.length && !error
  const senalComuna = comuna ? senales.data?.comunas[comuna] : undefined
  const aguaElegido = elegido ? aguaPorMunicipio[elegido] : undefined
  const esModelo = vista === 'modelo'

  return (
    <section className={`visor vista-${vista}`}>
      <aside className="visor-lado" aria-label="Controles del mapa">
        <h1>{propiosSesion ? 'Dengue en tus municipios' : 'Dengue en Colombia'}</h1>

        <div className="vistas" role="tablist" aria-label="Versión del mapa">
          {(['real', 'modelo'] as Vista[]).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={v === vista} className={`vista-${v}`}
              disabled={v === 'modelo' && !hayModelo} onClick={() => setVista(v)}>
              {VISTAS[v].boton}
              <small>{v === 'real' ? `SIVIGILA · ${casosHasta || 'casos notificados'}` : hayModelo ? `Modelo A ${r?.modelo.version_modelo} · semana ${r?.modelo.semana} de ${r?.modelo.anio}` : 'sin predicción'}</small>
            </button>
          ))}
        </div>

        {sinApi && (
          <p className="aviso">
            <strong>Sin conexión con la API:</strong> se muestran los casos de {respaldo.data?.anio ?? 2024} guardados en el panel (SIVIGILA). No hay predicción.
          </p>
        )}
        {esModelo && (
          <div className={`fiabilidad ${fiable.fiable ? 'ok' : 'baja'}`}>
            <b>{fiable.fiable ? 'Modelo validado contra el canal endémico' : 'Fiabilidad baja: usar para ordenar, no para declarar brotes'}</b>
            {r?.modelo.simulado && <> <Simulado /></>}
            {!fiable.fiable && (
              <details>
                <summary>Por qué ({fiable.motivos.length} métricas por debajo de la meta)</summary>
                <ul>{fiable.motivos.map((t) => <li key={t}>{t}</li>)}</ul>
              </details>
            )}
            {r?.modelo.conectado && (
              <p className="nota-conectado">Usa los casos de hace 2 semanas y el SIVIGILA abierto llega a {r.modelo.anio}: esta es su
                última predicción posible (semana {r.modelo.semana}, {horizonte}). Cubre los {fmt(r.modelo.municipios_con_prediccion ?? conPrediccion)} municipios
                con más casos; el resto sale «sin predicción». Con el reporte semanal del INS predeciría la semana actual.</p>
            )}
            <small>Prueba 2023–2024 · umbrales: medio ≥ {coma(r?.modelo.umbrales.medio)}, alto ≥ {coma(r?.modelo.umbrales.alto)} · metas en docs/metas_modelo_a.md</small>
          </div>
        )}
        {esModelo && kpi.modelo.pctAlto > 80 && (modo === 'comparado' ? (
          <p className="aviso">El modelo pone el {fmt(kpi.modelo.pctAlto)} % de estos municipios en alto, así que el mapa muestra el
            «Riesgo comparado»: rojo es el tercio con mayor probabilidad {propiosSesion ? 'del país' : 'entre los visibles'}, no un brote declarado.{' '}
            <button type="button" className="enlace" onClick={() => elegirModo('riesgo')}>Ver el nivel del modelo</button></p>
        ) : (
          <p className="aviso">El modelo pone el {fmt(kpi.modelo.pctAlto)} % de estos municipios en alto. El nivel solo no ayuda a decidir.{' '}
            <button type="button" className="enlace" onClick={() => elegirModo('comparado')}>Ver riesgo comparado</button></p>
        ))}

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
            <option value="">{propiosSesion ? 'Mis municipios' : 'Todo el país'}</option>
            {deptos.map((d) => <option key={d.cod_dpto} value={d.cod_dpto}>{nombreTitulo(d.nombre)}</option>)}
          </select>
        </label>
        {(propiosSesion || depto) && opcionesMunicipio.length > 0 && (
          <label className="campo">
            Municipio
            <select value={elegido && opcionesMunicipio.some((x) => x.cod === elegido) ? elegido : ''}
              onChange={(e) => (e.target.value ? irAMunicipio(e.target.value) : irADepto(propiosSesion ? null : depto))}>
              <option value="">{propiosSesion ? 'Todos mis municipios' : `Todo ${nombreDepto}`}</option>
              {opcionesMunicipio.map((x) => (
                <option key={x.cod} value={x.cod}>{nombreTitulo(x.nombre)}{variosDeptos && ` · ${nombreTitulo(x.departamento)}`}</option>
              ))}
            </select>
          </label>
        )}
        {(depto || elegido) && (
          <p className="migas">
            <button type="button" onClick={() => irADepto(null)}>← {propiosSesion ? 'Mis municipios' : 'Colombia'}</button>
            {depto && <> / <button type="button" onClick={() => irADepto(depto)}>{nombreDepto}</button></>}
            {m && <> / <strong>{nombreTitulo(m.nombre)}</strong></>}
          </p>
        )}

        <h2>{nombreDepto} · {esModelo ? 'predicción' : 'datos reales'} {cargando && <small>· cargando…</small>}</h2>
        <div className="kpis">
          <div className="kpi"><b>{fmt(kpi.municipios)}</b><small>municipios</small></div>
          {esModelo ? (
            <>
              <div className="kpi alto"><b>{fmt(kpi.modelo.enAlto)}</b><small>en riesgo alto según el modelo ({fmt(kpi.modelo.pctAlto)} % de {fmt(kpi.modelo.conPrediccion)} con predicción)</small></div>
              <div className="kpi"><b>{fmt(kpi.modelo.enMedio)}</b><small>en riesgo moderado</small></div>
              <div className="kpi"><b>{fmt(kpi.modelo.poblacionEnAlto)}</b><small>personas en municipios en alto</small></div>
            </>
          ) : (
            <>
              <div className="kpi alto"><b>{fmt(kpi.real.casosAnio)}</b><small>casos notificados en {anioCasos ?? ''}</small></div>
              <div className="kpi"><b>{fmt(kpi.real.casos4s)}</b><small>casos recientes ({casosHasta})</small></div>
              {!sinApi && <div className="kpi alto"><b>{fmt(kpi.real.sobreCanal)}</b><small>municipios sobre el canal endémico (4 semanas)</small></div>}
              <div className="kpi"><b>{fmt(kpi.real.conInundacion)}</b><small>municipios con inundación en 12 meses</small></div>
            </>
          )}
          <div className="kpi"><b>{fmt(kpi.real.centros)}</b><small>hospitales y clínicas</small></div>
          {!sinApi && <div className="kpi"><b>{fmt(kpi.senales)}</b><small>señales de la app en 7 días {r?.senales_simuladas && <Simulado />}</small></div>}
        </div>

        {hayCambios && (
          <button type="button" className="boton-sec" onClick={restablecer}>Restablecer vista</button>
        )}

        <h2>Color del mapa</h2>
        <div className="segmento" role="group" aria-label="Dato que colorea el mapa">
          {modosVista.map((x) => (
            <button key={x} type="button" aria-pressed={x === modo} onClick={() => elegirModo(x)}>{MODOS[x].boton}</button>
          ))}
        </div>

        <h2>Capas</h2>
        <div className="capas-lista">
          {capasDisponibles.map((c) => (
            <label key={c} className="check">
              <input type="checkbox" checked={capas[c]} onChange={(e) => setCapas({ ...capas, [c]: e.target.checked })} />
              {CAPAS_VISIBLES[c]}
              {c === 'comunas' && !comunasCiudad.length && <small> (al elegir una de las 53 ciudades)</small>}
            </label>
          ))}
          {esModelo && <small className="pista">Columnas y concentración de casos están en «Datos reales».</small>}
        </div>

        {m && (
          <div className="ficha">
            <button type="button" className="cerrar" onClick={() => irAMunicipio(null)} aria-label="Cerrar la ficha del municipio">✕</button>
            <h2>{nombreTitulo(m.nombre)}</h2>
            <p className="sub">{m.departamento && `${nombreTitulo(m.departamento)} · `}Código DANE {m.cod}</p>
            {esModelo ? (
              <div className="bloque bloque-modelo">
                <b className="etq-modelo">Predicción del modelo</b>
                <dl className="datos">
                  <dt>Nivel</dt><dd><strong className="nivel" style={{ background: rgb(RGB_NIVEL[m.modelo.nivel]) }}>{m.modelo.nivel === 'sin_datos' ? 'Sin predicción' : NIVELES[m.modelo.nivel].texto}</strong> {r?.modelo.simulado && <Simulado />}</dd>
                  <dt>Probabilidad</dt><dd>{pct(m.modelo.probabilidad)} de brote en 2 a 4 semanas</dd>
                  {modo === 'comparado' && pintor.nivel(m) && <><dt>Comparado</dt><dd>{NIVELES[pintor.nivel(m)!].texto} dentro de {propiosSesion ? 'Colombia' : nombreDepto}</dd></>}
                  <dt>Semana</dt><dd>{r?.modelo.semana} de {r?.modelo.anio} · emitida {r?.modelo.fecha_dato}</dd>
                </dl>
                <small>Estimación, no declaración oficial de brote.</small>
              </div>
            ) : (
              <div className="bloque bloque-real">
                <b className="etq-real">Datos reales (SIVIGILA)</b>
                <dl className="datos">
                  <dt>Casos {anioCasos}</dt><dd>{fmt(m.observado.casos_anio)}</dd>
                  <dt>Casos recientes</dt><dd>{fmt(m.observado.casos_4s)} <small>({casosHasta})</small></dd>
                  {m.observado.incidencia_4s != null && <><dt>Por 100 mil habitantes</dt><dd>{fmt(m.observado.incidencia_4s, 1)}</dd></>}
                  {m.observado.semanas_sobre_canal_4s != null && <><dt>Sobre el canal</dt><dd>{m.observado.semanas_sobre_canal_4s} de las últimas 4 semanas</dd></>}
                  {m.observado.anios_con_brote_5 != null && <><dt>Años con brote</dt><dd>{m.observado.anios_con_brote_5} de los últimos 5</dd></>}
                </dl>
              </div>
            )}
            <div className="bloque">
              <b>Territorio</b>
              <dl className="datos">
                {m.contexto.poblacion != null && <><dt>Población</dt><dd>{fmt(m.contexto.poblacion)} <small>({fmt((m.contexto.pct_urbano ?? 0) * 100)} % urbana)</small></dd></>}
                {m.contexto.altitud_m != null && <><dt>Altitud</dt><dd>{fmt(m.contexto.altitud_m)} m</dd></>}
                {!sinApi && <><dt>Calidad del agua</dt><dd>{m.contexto.irca != null ? `${fmt(m.contexto.irca, 1)} · ${textoIrca(m.contexto.irca)}` : 'sin dato'}</dd></>}
                <dt>Inundaciones</dt><dd>{aguaElegido ? `${aguaElegido.eventos} en 12 meses (última ${aguaElegido.ultima})` : 'ninguna registrada en 12 meses'}</dd>
                <dt>Hospitales y clínicas</dt><dd>{fmt(centrosPorMunicipio[m.cod] ?? 0)} <small>(OpenStreetMap)</small></dd>
                {!sinApi && (
                  <>
                    <dt>Clima (2 semanas)</dt>
                    <dd>
                      {clima.isPending ? 'consultando NASA POWER…' : clima.data
                        ? `${fmt(clima.data.lluvia_2s)} mm de lluvia (percentil ${fmt(clima.data.percentiles.lluvia_2s)}), ${fmt(clima.data.temp_2s, 1)} °C (percentil ${fmt(clima.data.percentiles.temp_2s)})`
                        : 'no disponible'}
                    </dd>
                    <dt>Señales de la app (7 días)</dt><dd>{m.comunidad.senales_7d == null ? `pocos datos (menos de ${MINIMO_GRUPO})` : <>{fmt(m.comunidad.senales_7d)} {r?.senales_simuladas && <Simulado />}</>}</dd>
                  </>
                )}
              </dl>
            </div>
            {comunasCiudad.length > 0 && <p className="pista">Tiene {comunasCiudad.length} comunas o localidades en el mapa: haz clic en una para ver su población.</p>}
            <p><Link to={`/municipio/${m.cod}`}>Serie del municipio: casos reales y lo que predijo el modelo →</Link></p>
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
            <p className="pista">No hay casos ni predicción por comuna: los datos se publican por municipio.</p>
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
                      {esModelo ? pct(v) : fmt(v, modo === 'incidencia_4s' ? 1 : 0)}
                      {nivel && <small> {modo === 'comparado' ? `tercio ${TERCIO[nivel]}` : NIVELES[nivel].texto}</small>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        )}
        <div className="descargas">
          <span>Descargar lista de {nombreDepto}:</span>
          <button type="button" className="boton-sec" onClick={descargar} disabled={!enAmbito.length}>CSV</button>
          <button type="button" className="boton-sec" onClick={descargarExcel} disabled={!enAmbito.length}>Excel (.xlsx)</button>
        </div>
        <small className="pista">Las columnas «real_» son casos notificados y «modelo_» la estimación.</small>

        <p className="fuentes">
          «Datos reales» son casos notificados al SIVIGILA (INS) y OpenDengue, con meses de retraso. «Predicción» es una
          estimación del Modelo A con datos públicos, no una declaración oficial de brote. Por debajo del municipio solo hay
          población expuesta. Otras fuentes: NASA POWER, IRCA (INS), UNGRD, DANE (MGN 2025 y Censo 2018), OpenStreetMap (ODbL).
        </p>
      </aside>

      <div className="visor-mapa">
        <div ref={contenedor} className="lienzo" />
        <div className="sello-vista">{sello}</div>
        {(cargando || !listo) && !error && <div className="cargando-mapa" role="status">Cargando el mapa…</div>}
        <div className="leyenda-mapa" role="region" aria-label="Leyenda del mapa">
          <b>{propiosSesion && modo === 'comparado' ? 'Probabilidad del modelo repartida en tercios de todo el país' : MODOS[modo].titulo}</b>
          {esModelo ? (
            <div className="filas">
              {ORDEN_NIVELES.map((n) => (
                <span key={n}><i style={{ background: rgb(RGB_NIVEL[n]) }} />{n === 'sin_datos' ? 'Sin predicción' : NIVELES[n].texto}</span>
              ))}
            </div>
          ) : (
            <>
              <div className="rampa" style={{ background: `linear-gradient(90deg, ${RAMPA.map(rgb).join(',')})` }} />
              <div className="extremos">
                <span>{modo === 'semanas_sobre_canal_4s' || modo === 'anios_con_brote_5' ? '0' : 'menos'}</span>
                <span>{modo === 'semanas_sobre_canal_4s' ? 'semanas sobre el canal' : modo === 'anios_con_brote_5' ? 'años con brote' : propiosSesion ? 'por posición en el país' : 'por posición entre los visibles'}</span>
                <span>{modo === 'semanas_sobre_canal_4s' ? '4' : modo === 'anios_con_brote_5' ? '5' : 'más'}</span>
              </div>
              <span><i style={{ background: rgb(RGB_NIVEL.sin_datos) }} />sin dato</span>
            </>
          )}
          {!esModelo && capas.columnas && <small>Altura de la columna: casos del año (raíz cuadrada)</small>}
          {!esModelo && capas.calor && <small>Mancha: concentración de casos recientes</small>}
          {capas.agua && <span><i className="circ" style={{ background: 'rgb(37,99,200)' }} />Inundación o creciente ({agua.data?.desde} a {agua.data?.hasta})</span>}
          {capas.centros && <span><i className="circ" style={{ background: 'rgb(123,75,160)' }} />Hospital o clínica</span>}
          {capas.comunas && comunasCiudad.length > 0 && (
            <>
              <b>Comunas: personas que viven ahí (Censo 2018)</b>
              <div className="rampa" style={{ background: `linear-gradient(90deg, ${RAMPA.map(rgb).join(',')})` }} />
              <div className="extremos"><span>menos</span><span>exposición, no riesgo</span><span>más</span></div>
            </>
          )}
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
