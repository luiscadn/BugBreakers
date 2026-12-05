// Capas de deck.gl del mapa nacional (patrón del visor de DataBridge: polígonos, columnas 3D, calor, puntos y rótulos).
import { ColumnLayer, GeoJsonLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import { HeatmapLayer } from '@deck.gl/aggregation-layers'
import type { Layer, PickingInfo } from '@deck.gl/core'
import { CollisionFilterExtension } from '@deck.gl/extensions'
import type { Feature, Geometry, Point } from 'geojson'
import {
  centroCaja,
  nombreTitulo,
  type Capa,
  type CapaAgua,
  type PropsCentro,
  type PropsComuna,
  type PropsDepartamento,
  type PropsMunicipio,
} from './datosMapa'
import { escalaPercentil, rampa, type Municipio, type Pintor, type Vista } from './logica'

export type CapaVisible = 'municipios' | 'departamentos' | 'columnas' | 'calor' | 'agua' | 'centros' | 'comunas'

/** Capas que muestran casos reales: solo existen en la vista de datos reales, nunca encima de la predicción. */
export const CAPAS_SOLO_REAL: CapaVisible[] = ['columnas', 'calor']

export const CAPAS_VISIBLES: Record<CapaVisible, string> = {
  municipios: 'Municipios coloreados',
  departamentos: 'Límites y nombres de departamentos',
  columnas: 'Columnas 3D: casos del año',
  calor: 'Concentración de casos recientes',
  agua: 'Inundaciones y crecientes (UNGRD)',
  centros: 'Hospitales y clínicas (OSM)',
  comunas: 'Comunas: población expuesta',
}

export type Entrada = {
  geoMun: Capa<PropsMunicipio>
  geoDep: Capa<PropsDepartamento>
  comunas: Feature<Geometry, PropsComuna>[]
  centros?: Capa<PropsCentro, Point>
  agua?: CapaAgua
  porCod: Record<string, Municipio>
  enAmbito: Municipio[]
  pintor: Pintor
  modo: string
  vista: Vista
  depto: string | null
  elegido: string | null
  comuna: string | null
  ranking: Municipio[]
  capas: Record<CapaVisible, boolean>
  /** Municipios que la sesión ve a detalle; `null` = todos (administrador). Los demás van en gris y sin clic. */
  propios: Set<string> | null
  alClicMunicipio: (cod: string) => void
  alClicComuna: (id: string) => void
}

// Sobre el mapa base claro: bordes y halos blancos, y la selección en el verde azulado del logo.
const HALO: [number, number, number] = [255, 255, 255]

export function capasDeck(e: Entrada): Layer[] {
  const L: Layer[] = []
  const propio = (cod: string) => e.propios === null || e.propios.has(cod)
  const enDepto = (cod: string) => propio(cod) && (!e.depto || cod.startsWith(e.depto))
  const hayComunas = e.capas.comunas && e.comunas.length > 0
  const real = e.vista === 'real'

  if (e.capas.municipios) {
    L.push(
      new GeoJsonLayer<PropsMunicipio>({
        id: 'municipios',
        data: e.geoMun,
        pickable: true,
        stroked: true,
        filled: true,
        getFillColor: (f) => {
          const cod = f.properties.cod_mpio
          if (!propio(cod)) return [196, 203, 207, 150] // gris de contexto: fuera de los municipios de la entidad (sin datos ni clic)
          const m = e.porCod[cod]
          const color = m ? e.pintor.color(m) : [213, 219, 222]
          const alfa = !enDepto(cod) ? 45 : hayComunas && cod === e.elegido ? 40 : real && e.capas.columnas ? 120 : 215
          return [...color, alfa] as [number, number, number, number]
        },
        getLineColor: (f) => (f.properties.cod_mpio === e.elegido ? [2, 72, 75, 255] : [255, 255, 255, 200]),
        getLineWidth: (f) => (f.properties.cod_mpio === e.elegido ? 3 : 0.5),
        lineWidthUnits: 'pixels',
        onClick: (i: PickingInfo<Feature<Geometry, PropsMunicipio>>) =>
          i.object && propio(i.object.properties.cod_mpio) && e.alClicMunicipio(i.object.properties.cod_mpio),
        updateTriggers: {
          getFillColor: [e.modo, e.depto, e.elegido, e.pintor, hayComunas, e.capas.columnas, e.vista, e.propios],
          getLineColor: e.elegido,
          getLineWidth: e.elegido,
        },
      }),
    )
  }

  if (hayComunas) {
    const t = escalaPercentil(e.comunas.map((f) => f.properties.personas ?? 0))
    L.push(
      new GeoJsonLayer<PropsComuna>({
        id: 'comunas',
        data: e.comunas,
        pickable: true,
        stroked: true,
        filled: true,
        getFillColor: (f) => [...rampa(t(f.properties.personas ?? undefined) ?? 0), 200] as [number, number, number, number],
        getLineColor: (f) => (f.properties.id === e.comuna ? [2, 72, 75, 255] : [255, 255, 255, 230]),
        getLineWidth: (f) => (f.properties.id === e.comuna ? 3 : 1),
        lineWidthUnits: 'pixels',
        onClick: (i: PickingInfo<Feature<Geometry, PropsComuna>>) => i.object && e.alClicComuna(i.object.properties.id),
        updateTriggers: { getLineColor: e.comuna, getLineWidth: e.comuna },
      }),
    )
  }

  if (e.capas.departamentos) {
    L.push(
      new GeoJsonLayer<PropsDepartamento>({
        id: 'departamentos',
        data: e.geoDep,
        stroked: true,
        filled: false,
        getLineColor: (f) => (f.properties.cod_dpto === e.depto ? [2, 72, 75, 255] : [2, 72, 75, 140]),
        getLineWidth: (f) => (f.properties.cod_dpto === e.depto ? 2.5 : 1.1),
        lineWidthUnits: 'pixels',
        updateTriggers: { getLineColor: e.depto, getLineWidth: e.depto },
      }),
    )
  }

  if (real && e.capas.calor) {
    L.push(
      new HeatmapLayer<Municipio>({
        id: 'calor',
        data: e.enAmbito.filter((m) => (m.observado.casos_4s ?? 0) > 0),
        getPosition: (m) => [m.lon, m.lat],
        getWeight: (m) => m.observado.casos_4s ?? 0,
        radiusPixels: e.depto ? 60 : 40,
        intensity: 1.2,
        threshold: 0.04,
      }),
    )
  }

  if (real && e.capas.columnas) {
    L.push(
      new ColumnLayer<Municipio>({
        id: 'columnas',
        data: e.enAmbito.filter((m) => (m.observado.casos_anio ?? 0) > 0),
        pickable: true,
        extruded: true,
        diskResolution: 12,
        radius: e.depto ? 2500 : 6000,
        // Raíz cuadrada: los casos van de 1 a decenas de miles y una escala lineal escondería casi todos.
        getElevation: (m) => Math.sqrt(m.observado.casos_anio ?? 0),
        elevationScale: e.depto ? 300 : 900,
        getPosition: (m) => [m.lon, m.lat],
        getFillColor: (m) => [...e.pintor.color(m), 235] as [number, number, number, number],
        onClick: (i: PickingInfo<Municipio>) => i.object && e.alClicMunicipio(i.object.cod),
        updateTriggers: { getFillColor: [e.modo, e.pintor] },
      }),
    )
  }

  if (e.capas.agua && e.agua) {
    L.push(
      new ScatterplotLayer({
        id: 'agua',
        data: e.agua.features.filter((f) => enDepto(f.properties.cod_mpio)),
        pickable: true,
        getPosition: (f: CapaAgua['features'][number]) => f.geometry.coordinates as [number, number],
        getRadius: (f: CapaAgua['features'][number]) => 4 + 2.5 * Math.sqrt(f.properties.eventos),
        radiusUnits: 'pixels',
        getFillColor: [37, 99, 200, 185],
        stroked: true,
        getLineColor: [255, 255, 255, 235],
        lineWidthUnits: 'pixels',
        getLineWidth: 1,
      }),
    )
  }

  if (e.capas.centros && e.centros) {
    L.push(
      new ScatterplotLayer({
        id: 'centros',
        data: e.centros.features.filter((f) => enDepto(f.properties.cod_mpio)),
        pickable: true,
        getPosition: (f: Feature<Point, PropsCentro>) => f.geometry.coordinates as [number, number],
        getRadius: e.depto ? 4 : 2.5,
        radiusUnits: 'pixels',
        getFillColor: (f: Feature<Point, PropsCentro>) => (f.properties.urgencias ? [123, 75, 160, 235] : [123, 75, 160, 160]),
        stroked: true,
        getLineColor: HALO,
        lineWidthUnits: 'pixels',
        getLineWidth: 1,
      }),
    )
  }

  // Rótulos: nombres de departamento en el país; puesto en el ranking dentro de un departamento
  // o, para una entidad, en sus municipios.
  // `prioridad` decide cuál se queda cuando dos rótulos se pisan: el mejor puesto del ranking gana.
  const rotulos: { pos: [number, number]; texto: string; prioridad: number }[] = e.depto || e.propios
    ? e.ranking.slice(0, 10).map((m, i) => ({ pos: [m.lon, m.lat], texto: `${i + 1} · ${nombreTitulo(m.nombre)}`, prioridad: 10 - i }))
    : e.capas.departamentos
      ? e.geoDep.features.map((f) => ({ pos: centroCaja(f.geometry), texto: nombreTitulo(f.properties.nombre), prioridad: 0 }))
      : []
  if (rotulos.length) {
    L.push(
      new TextLayer({
        id: 'rotulos',
        data: rotulos,
        getPosition: (r: (typeof rotulos)[number]) => r.pos,
        getText: (r: (typeof rotulos)[number]) => r.texto,
        // Texto oscuro con contorno blanco, nunca por debajo de 12 px (legible sobre el tema claro).
        getSize: e.depto || e.propios ? 13 : 12,
        getColor: [10, 46, 48],
        fontFamily: 'system-ui, "Segoe UI", Roboto, sans-serif',
        fontWeight: 700,
        outlineWidth: 4,
        outlineColor: HALO,
        fontSettings: { sdf: true },
        characterSet: 'auto',
        billboard: true,
        getPixelOffset: e.depto || e.propios ? [0, -14] : [0, 0],
        // Los rótulos que se pisan no se dibujan: queda el de mayor prioridad.
        extensions: [new CollisionFilterExtension()],
        collisionEnabled: true,
        getCollisionPriority: (r: (typeof rotulos)[number]) => r.prioridad,
        collisionTestProps: { sizeScale: 1.6 },
      }),
    )
  }
  return L
}
