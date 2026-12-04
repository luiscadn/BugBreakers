import { useEffect, useMemo, useState } from 'react'
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import {
  MINIMO_GRUPO,
  useCasos,
  useComunas,
  useDepartamentos,
  useMunicipios,
  useSenales,
  type PropsZona,
  type Zonas,
} from './datosMapa'
import {
  ID_TRAMA_SIN_DATOS,
  NIVELES,
  ORDEN_NIVELES,
  cortesTerciles,
  nivelDe,
  rellenoDe,
  type Nivel,
} from './niveles'

const CENTRO: [number, number] = [4.6, -74.1]
const numero = new Intl.NumberFormat('es-CO')
const BORDE = { color: '#FFFFFF', weight: 1.2, opacity: 1 }
const BORDE_ACTIVO = { color: '#16404A', weight: 3, opacity: 1 }

const filtrar = (zonas: Zonas | undefined, cumple: (p: PropsZona) => boolean): Zonas | undefined =>
  zonas && { type: 'FeatureCollection', features: zonas.features.filter((f) => cumple(f.properties)) }

function Encuadrar({ zonas }: { zonas: Zonas }) {
  const mapa = useMap()
  useEffect(() => {
    const limites = L.geoJSON(zonas).getBounds()
    if (limites.isValid()) mapa.fitBounds(limites, { padding: [24, 24] })
  }, [mapa, zonas])
  return null
}

function Simulado() {
  return <span className="simulado">Simulado</span>
}

export default function RankingMapaPage() {
  // Niveles: país (departamentos) → departamento (municipios) → ciudad (comunas).
  const [depto, setDepto] = useState<PropsZona | null>(null)
  const [ciudad, setCiudad] = useState<PropsZona | null>(null)
  const [elegida, setElegida] = useState<PropsZona | null>(null)

  const departamentos = useDepartamentos()
  const municipios = useMunicipios(depto !== null)
  const comunas = useComunas(depto !== null)
  const casos = useCasos()
  const senales = useSenales()

  const enComunas = ciudad !== null
  const ciudadesConComunas = useMemo(
    () => new Set(comunas.data?.features.map((f) => f.properties.cod_mpio)),
    [comunas.data],
  )

  const municipiosDepto = useMemo(
    () => (depto ? filtrar(municipios.data, (p) => p.cod_depto === depto.cod) : undefined),
    [depto, municipios.data],
  )
  const zonas = useMemo<Zonas | undefined>(() => {
    if (ciudad) return filtrar(comunas.data, (p) => p.cod_mpio === ciudad.cod)
    return depto ? municipiosDepto : departamentos.data
  }, [ciudad, depto, comunas.data, municipiosDepto, departamentos.data])

  // Valor que se pinta en cada nivel. En comunas no hay riesgo ni casos: solo señales de la app, agregadas.
  const valores = useMemo<Record<string, number | undefined> | undefined>(() => {
    if (!enComunas) return depto ? casos.data?.municipios : casos.data?.departamentos
    if (!senales.data) return undefined
    return Object.fromEntries(
      Object.entries(senales.data.comunas).map(([cod, s]) => {
        const total = s.reportes_7d + s.tests_7d
        return [cod, total < MINIMO_GRUPO ? undefined : total]
      }),
    )
  }, [enComunas, depto, casos.data, senales.data])

  const cortesDe = (z: Zonas | undefined, v: Record<string, number | undefined> | undefined) =>
    cortesTerciles((z?.features ?? []).map((f) => v?.[f.properties.cod] ?? 0))
  const cortes = useMemo(() => cortesDe(zonas, valores), [zonas, valores])
  const cortesMunicipios = useMemo(
    () => cortesDe(municipiosDepto, casos.data?.municipios),
    [municipiosDepto, casos.data],
  )
  const nivelZona = (cod: string): Nivel => nivelDe(valores?.[cod], cortes)

  const unidad = enComunas ? 'señales' : 'casos'
  const textoSinDatos = enComunas ? `Pocos datos (menos de ${MINIMO_GRUPO})` : 'Sin casos notificados'
  const textoNivel = (n: Nivel) => (n === 'sin_datos' ? textoSinDatos : NIVELES[n].texto)
  const rangos: Record<Nivel, string> = {
    bajo: `menos de ${numero.format(cortes[0])} ${unidad}`,
    medio: `${numero.format(cortes[0])} a ${numero.format(Math.max(cortes[0], cortes[1] - 1))} ${unidad}`,
    alto: `${numero.format(cortes[1])} ${unidad} o más`,
    sin_datos: textoSinDatos,
  }

  const ranking = useMemo(
    () =>
      (zonas?.features ?? [])
        .map((f) => ({ ...f.properties, valor: valores?.[f.properties.cod] }))
        .filter((z) => z.valor !== undefined)
        .sort((a, b) => b.valor! - a.valor!)
        .slice(0, 10),
    [zonas, valores],
  )

  const irAlPais = () => {
    setDepto(null)
    setCiudad(null)
    setElegida(null)
  }
  const irAlDepto = () => {
    setCiudad(null)
    setElegida(null)
  }
  const alHacerClic = (p: PropsZona) => {
    if (!depto) return setDepto(p)
    setElegida(p)
    if (!enComunas && ciudadesConComunas.has(p.cod)) setCiudad(p)
  }

  const error = departamentos.error ?? municipios.error ?? comunas.error ?? casos.error ?? senales.error
  const cargando = !zonas || !valores
  const anio = casos.data?.anio ?? ''
  const esComuna = elegida?.cod.includes('-') ?? false
  const senalElegida = elegida && (esComuna ? senales.data?.comunas : senales.data?.municipios)?.[elegida.cod]
  const senalOculta = senalElegida ? senalElegida.reportes_7d + senalElegida.tests_7d < MINIMO_GRUPO : false

  return (
    <section>
      <h1>Mapa y ranking de prioridad</h1>
      {enComunas ? (
        <p className="aviso">
          <Simulado /> <strong>Señales de la comunidad:</strong> reportes y cuestionarios de la app en los últimos 7
          días, agregados por comuna. Son datos ficticios de demostración. Por debajo del municipio no hay riesgo
          predicho ni casos públicos: este nivel no muestra dónde habrá dengue.
        </p>
      ) : (
        <p className="aviso">
          <strong>Dato provisional:</strong> casos de dengue notificados en {anio} (SIVIGILA, INS). No es el riesgo
          predicho por el modelo. Los niveles son terciles de las zonas que se ven en el mapa.
        </p>
      )}

      <p className="migas">
        {!depto && <strong>Colombia · haz clic en un departamento para ver sus municipios</strong>}
        {depto && (
          <>
            <button type="button" onClick={irAlPais}>← Colombia</button> /{' '}
            {ciudad ? (
              <>
                <button type="button" onClick={irAlDepto}>{depto.nombre}</button> / <strong>{ciudad.nombre}</strong>
              </>
            ) : (
              <strong>{depto.nombre}</strong>
            )}
          </>
        )}
      </p>

      {error && <p role="alert">Error: {error.message}</p>}

      {/* Trama de "sin datos": los polígonos de Leaflet la usan con fill="url(#…)". */}
      <svg width="0" height="0" aria-hidden="true" className="defs-mapa">
        <defs>
          <pattern id={ID_TRAMA_SIN_DATOS} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill={NIVELES.sin_datos.color} />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#9AA5AD" strokeWidth="1.5" />
          </pattern>
        </defs>
      </svg>

      <div className="mapa-y-lado">
        <div>
          <div className="marco-mapa">
            <MapContainer center={CENTRO} zoom={5} zoomSnap={0.25} className="mapa">
              {/* Fondo claro (océanos, países vecinos y ciudades) para que el mapa no quede flotando. */}
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                subdomains="abcd"
                maxZoom={19}
              />
              {!cargando && (
                <>
                  <Encuadrar zonas={zonas} />
                  <GeoJSON
                    // La capa de Leaflet no se actualiza sola: la clave fuerza a recrearla al cambiar de nivel.
                    key={`${ciudad?.cod ?? depto?.cod ?? 'pais'}-${cortes.join('-')}`}
                    data={zonas}
                    style={(f) => ({
                      ...BORDE,
                      fillColor: rellenoDe(nivelZona((f!.properties as PropsZona).cod)),
                      fillOpacity: 0.9,
                    })}
                    onEachFeature={(f, capa) => {
                      const p = f.properties as PropsZona
                      const forma = capa as L.Path
                      capa.bindTooltip(`${p.nombre}: ${textoNivel(nivelZona(p.cod))}`, { sticky: true })
                      capa.on({
                        mouseover: () => forma.setStyle(BORDE_ACTIVO).bringToFront(),
                        mouseout: () => forma.setStyle(BORDE),
                        click: () => alHacerClic(p),
                      })
                    }}
                  />
                </>
              )}
            </MapContainer>
            <svg className="norte" viewBox="0 0 32 64" role="img" aria-label="Norte">
              <text x="16" y="12" textAnchor="middle">N</text>
              <path d="M16 60V20M7 32l9-13 9 13" />
            </svg>
          </div>

          <p className="titulo-leyenda">
            {enComunas ? (
              <>Señales de la comunidad en 7 días <Simulado /></>
            ) : (
              <>Casos de dengue notificados en {anio}</>
            )}
          </p>
          <ul className="leyenda">
            {ORDEN_NIVELES.map((n) => (
              <li key={n}>
                <span className={`muestra${n === 'sin_datos' ? ' muestra-trama' : ''}`} style={{ backgroundColor: NIVELES[n].color }} />
                <strong>{n === 'sin_datos' && enComunas ? 'Pocos datos' : NIVELES[n].texto}</strong>
                <small>{rangos[n]}</small>
              </li>
            ))}
          </ul>
        </div>

        <aside className="lado">
          {elegida && esComuna && (
            <div className="ficha">
              <h2>{elegida.nombre}</h2>
              <p>{elegida.tipo} de {ciudad?.nombre}</p>
              <p>Nivel de señales: <strong>{textoNivel(nivelZona(elegida.cod))}</strong></p>
              {senalElegida && !senalOculta && (
                <>
                  <p>Reportes en 7 días: {numero.format(senalElegida.reportes_7d)} <Simulado /></p>
                  <p>Cuestionarios de síntomas: {numero.format(senalElegida.tests_7d)} <Simulado /></p>
                  <p>Con recomendación de prueba: {numero.format(senalElegida.tests_recomendacion_7d)} <Simulado /></p>
                </>
              )}
              <p className="pista">No hay riesgo predicho por comuna: el riesgo se estima por municipio.</p>
            </div>
          )}
          {elegida && !esComuna && (
            <div className="ficha">
              <h2>{elegida.nombre}</h2>
              <p>
                Nivel por casos: <strong>{NIVELES[nivelDe(casos.data?.municipios[elegida.cod], cortesMunicipios)].texto}</strong>
              </p>
              <p>Probabilidad de brote: pendiente del Modelo A</p>
              <p>Casos {anio}: {numero.format(casos.data?.municipios[elegida.cod] ?? 0)}</p>
              <p>
                Casos recientes: {numero.format(casos.data?.casos_4s.municipios[elegida.cod] ?? 0)}{' '}
                <small>({casos.data?.semanas_4s})</small>
              </p>
              {senalElegida && !senalOculta && (
                <p>
                  Señales de la app en 7 días: {numero.format(senalElegida.reportes_7d)} reportes y{' '}
                  {numero.format(senalElegida.tests_7d)} cuestionarios <Simulado />
                </p>
              )}
              <p>Código DIVIPOLA: {elegida.cod}</p>
              <p>Fecha del dato: {casos.data?.fecha_dato}</p>
            </div>
          )}
          {!elegida && depto && (
            <p className="pista">
              Haz clic en un municipio para ver su ficha. Las ciudades con comunas o localidades abren ese nivel.
            </p>
          )}

          <h2>{enComunas ? <>Con más señales <Simulado /></> : 'Con más casos'}</h2>
          {cargando ? (
            <p>Cargando…</p>
          ) : ranking.length === 0 ? (
            <p className="pista">Ninguna zona llega al mínimo de {MINIMO_GRUPO} registros.</p>
          ) : (
            <ol className="ranking">
              {ranking.map((z) => (
                <li key={z.cod}>
                  <span className="punto" style={{ backgroundColor: NIVELES[nivelZona(z.cod)].color }} />
                  <span className="nombre">{z.nombre}</span>
                  <span className="cifra">{numero.format(z.valor!)}</span>
                  <span className="etiqueta">{NIVELES[nivelZona(z.cod)].texto}</span>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </section>
  )
}
