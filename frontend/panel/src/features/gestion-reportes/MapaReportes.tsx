// Mapa de reportes (P3): cada reporte se dibuja como su celda de ~1 km, nunca como punto exacto.
// MapLibre (fondo claro de CARTO, sin clave) + deck.gl, como el mapa nacional.
import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import '../../shared/maplibreWorker'
import type { StyleSpecification } from 'maplibre-gl'
import { MapboxOverlay } from '@deck.gl/mapbox'
import { PolygonLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import type { PickingInfo } from '@deck.gl/core'
import 'maplibre-gl/dist/maplibre-gl.css'
import { titulo as tituloMunicipio } from '../../shared/municipios'
import { cajaCeldas, zonasPorRevisar, type Celda, type Estado } from './celdas'

const ESTILO_ONLINE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
const ESTILO_OFFLINE: StyleSpecification = {
  version: 8, sources: {}, layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': '#eef2f5' } }],
}
export const COLOR_ESTADO: Record<Estado, [number, number, number]> = {
  recibido: [230, 150, 20], verificado: [40, 110, 190], atendido: [40, 150, 90], descartado: [140, 150, 160],
}
const titulo = (t: string | null) => (t ? tituloMunicipio(t) : 'Zona')
// Los conteos solo se dibujan de cerca: de lejos los marcadores de una ciudad se montan y los números blancos
// tapaban el color del estado.
const ZOOM_CONTEOS = 9

/**
 * Límites de los departamentos, desde el GeoJSON del propio panel. Van siempre bajo los reportes: si el fondo de
 * CARTO no carga (red lenta, bloqueo o pérdida del contexto WebGL), el mapa sigue mostrando Colombia en vez de quedar en blanco.
 */
function agregarDepartamentos(m: maplibregl.Map) {
  if (m.getSource('departamentos')) return
  m.addSource('departamentos', { type: 'geojson', data: `${import.meta.env.BASE_URL}geo/departamentos.geojson` })
  // Debajo de los nombres de ciudades del fondo, para no taparlos.
  const antesDe = m.getStyle().layers?.find((l) => l.type === 'symbol')?.id
  m.addLayer({ id: 'departamentos-relleno', type: 'fill', source: 'departamentos', paint: { 'fill-color': '#f4f6f5', 'fill-opacity': 0.55 } }, antesDe)
  m.addLayer({ id: 'departamentos-borde', type: 'line', source: 'departamentos', paint: { 'line-color': '#9aa9ad', 'line-width': 0.8 } }, antesDe)
}
const TEXTO_ESTADO: Record<Estado, string> = { recibido: 'recibidos', verificado: 'verificados', atendido: 'atendidos', descartado: 'descartados' }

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

type Props = { celdas: Celda[]; elegida: string | null; alElegir: (id: string | null) => void }

export default function MapaReportes({ celdas, elegida, alElegir }: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const mapa = useRef<maplibregl.Map | null>(null)
  const overlay = useRef<MapboxOverlay | null>(null)
  const [listo, setListo] = useState(false)
  const [zoom, setZoom] = useState(5)

  useEffect(() => {
    let vivo = true
    let creado: maplibregl.Map | null = null
    estiloBase().then((style) => {
      if (!vivo || !contenedor.current) return
      creado = new maplibregl.Map({
        container: contenedor.current, style, center: [-75.5, 4.6], zoom: 5,
        attributionControl: { compact: true, customAttribution: 'Reportes anónimos de la app · © OpenStreetMap' },
      })
      creado.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      const m = creado
      // 'style.load' se repite si se cambia el estilo: los departamentos se vuelven a poner.
      m.on('style.load', () => agregarDepartamentos(m))
      // Si las teselas de CARTO fallan varias veces, se pasa al fondo plano (los departamentos siguen).
      let fallas = 0
      m.on('error', (e) => {
        const fuente = (e as unknown as { sourceId?: string }).sourceId
        if (fuente && fuente !== 'departamentos' && ++fallas === 3) m.setStyle(ESTILO_OFFLINE)
      })
      // Si el navegador pierde el contexto WebGL, al recuperarlo se vuelve a pintar todo.
      m.on('webglcontextrestored', () => m.triggerRepaint())
      m.on('zoomend', () => setZoom(m.getZoom()))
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

  // Encuadra cuando cambia el conjunto de celdas (filtros), no al elegir una.
  const claves = celdas.map((c) => c.id).join('|')
  useEffect(() => {
    const caja = cajaCeldas(celdas)
    if (!listo || !caja) return
    mapa.current?.fitBounds([[caja[0], caja[1]], [caja[2], caja[3]]], { padding: 50, maxZoom: 13, duration: 800 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, claves])

  // Al elegir una zona (en el mapa o en la lista de zonas), acerca el mapa a ella; al soltarla, vuelve a mostrarlas todas.
  const elegidaCelda = celdas.find((c) => c.id === elegida)
  useEffect(() => {
    if (!listo) return
    const caja = cajaCeldas(celdas)
    if (elegidaCelda) mapa.current?.flyTo({ center: [elegidaCelda.lon, elegidaCelda.lat], zoom: Math.max(mapa.current.getZoom(), 13), duration: 800 })
    else if (caja) mapa.current?.fitBounds([[caja[0], caja[1]], [caja[2], caja[3]]], { padding: 50, maxZoom: 13, duration: 800 })  // al soltar la zona
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, elegida])

  useEffect(() => {
    if (!listo || !overlay.current) return
    overlay.current.setProps({
      layers: [
        new PolygonLayer<Celda>({
          id: 'celdas',
          data: celdas,
          pickable: true,
          getPolygon: (c) => c.poligono,
          getFillColor: (c) => [...COLOR_ESTADO[c.urgente], c.id === elegida ? 230 : 150] as [number, number, number, number],
          getLineColor: (c) => (c.id === elegida ? [20, 20, 20, 255] : [255, 255, 255, 220]),
          getLineWidth: (c) => (c.id === elegida ? 3 : 1),
          lineWidthUnits: 'pixels',
          onClick: (i: PickingInfo<Celda>) => i.object && alElegir(i.object.id === elegida ? null : i.object.id),
          updateTriggers: { getFillColor: elegida, getLineColor: elegida, getLineWidth: elegida },
        }),
        // De lejos una celda de 1 km mide menos de un píxel: marcador con tamaño mínimo en el centro de la celda
        // (el centro redondeado, no la ubicación de nadie). Crece con la cantidad de reportes.
        new ScatterplotLayer<Celda>({
          id: 'marcas',
          data: celdas,
          pickable: true,
          getPosition: (c) => [c.lon, c.lat],
          getRadius: (c) => 150 * Math.sqrt(c.total),
          radiusMinPixels: 5,
          radiusMaxPixels: 16,
          getFillColor: (c) => [...COLOR_ESTADO[c.urgente], 235] as [number, number, number, number],
          stroked: true,
          getLineColor: (c) => (c.id === elegida ? [20, 20, 20, 255] : [255, 255, 255, 255]),
          getLineWidth: (c) => (c.id === elegida ? 2.5 : 1),
          lineWidthUnits: 'pixels',
          onClick: (i: PickingInfo<Celda>) => i.object && alElegir(i.object.id === elegida ? null : i.object.id),
          updateTriggers: { getLineColor: elegida, getLineWidth: elegida },
        }),
        // Cuántos reportes hay en la zona, sobre el marcador (solo si son 2 o más).
        new TextLayer<Celda>({
          id: 'conteos',
          data: celdas.filter((c) => c.total > 1),
          getPosition: (c) => [c.lon, c.lat],
          getText: (c) => String(c.total),
          getSize: 12,
          fontWeight: 700,
          getColor: [255, 255, 255, 255],
          getTextAnchor: 'middle',
          getAlignmentBaseline: 'center',
          visible: zoom >= ZOOM_CONTEOS,
        }),
      ],
      getTooltip: (info: PickingInfo) => {
        const object = info.object as Celda | undefined
        return object ? {
          html: `<b>${titulo(object.municipio)}</b><br><b>${object.total} ${object.total === 1 ? 'reporte' : 'reportes'}</b> en esta zona de ~1 km<br>` +
            (Object.keys(TEXTO_ESTADO) as Estado[]).filter((e) => object.porEstado[e]).map((e) => `${object.porEstado[e]} ${TEXTO_ESTADO[e]}`).join(' · ') +
            `<br>${object.porTipo.criadero} criaderos · ${object.porTipo.casos_en_zona} casos en la zona · ${object.porTipo.fumigacion_pendiente} fumigación<br><small>Clic para ver solo esta zona</small>`,
          className: 'tip-mapa',
        } : null
      },
    })
  }, [listo, celdas, elegida, alElegir, zoom])

  const porRevisar = zonasPorRevisar(celdas)
  const zona = celdas.find((c) => c.id === elegida)
  const totalReportes = celdas.reduce((n, c) => n + c.total, 0)

  return (
    <div className="mapa-reportes">
      <div ref={contenedor} className="lienzo" />
      <div className="panel-zonas">
        {zona ? (
          <>
            <b>{titulo(zona.municipio)} · zona de ~1 km</b>
            <span>{zona.total} {zona.total === 1 ? 'reporte' : 'reportes'}: {(Object.keys(TEXTO_ESTADO) as Estado[]).filter((e) => zona.porEstado[e]).map((e) => `${zona.porEstado[e]} ${TEXTO_ESTADO[e]}`).join(' · ')}</span>
            <span>{zona.porTipo.criadero} criaderos · {zona.porTipo.casos_en_zona} con síntomas · {zona.porTipo.fumigacion_pendiente} fumigación</span>
            <small>La lista de abajo muestra solo esta zona.</small>
            <button type="button" onClick={() => alElegir(null)}>Ver todas las zonas</button>
          </>
        ) : (
          <>
            <b>{celdas.length} {celdas.length === 1 ? 'zona' : 'zonas'} · {totalReportes} {totalReportes === 1 ? 'reporte' : 'reportes'}</b>
            {porRevisar.length > 0 ? (
              <>
                <small>Más reportes por verificar:</small>
                <ol>
                  {porRevisar.map((c) => (
                    <li key={c.id}><button type="button" onClick={() => alElegir(c.id)}>{titulo(c.municipio)} <em>{c.porEstado.recibido} por verificar</em></button></li>
                  ))}
                </ol>
              </>
            ) : <small>No hay reportes por verificar en estas zonas.</small>}
            <small>Clic en una zona del mapa para filtrar la lista.</small>
          </>
        )}
      </div>
      <div className="leyenda-reportes">
        <b>Estado que más pide acción en la zona</b>
        {(Object.keys(COLOR_ESTADO) as Estado[]).map((e) => (
          <span key={e}><i style={{ background: `rgb(${COLOR_ESTADO[e].join(',')})` }} />{e[0].toUpperCase() + e.slice(1)}</span>
        ))}
      </div>
    </div>
  )
}
