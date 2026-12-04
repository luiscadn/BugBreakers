import { useEffect, useMemo, useState } from 'react'
import { GeoJSON, MapContainer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useCasos, useDepartamentos, useMunicipios, type PropsZona, type Zonas } from './datosMapa'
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

function Encuadrar({ zonas }: { zonas: Zonas }) {
  const mapa = useMap()
  useEffect(() => {
    const limites = L.geoJSON(zonas).getBounds()
    if (limites.isValid()) mapa.fitBounds(limites, { padding: [24, 24] })
  }, [mapa, zonas])
  return null
}

export default function RankingMapaPage() {
  const [depto, setDepto] = useState<PropsZona | null>(null)
  const [elegida, setElegida] = useState<PropsZona | null>(null)

  const departamentos = useDepartamentos()
  const municipios = useMunicipios(depto !== null)
  const casos = useCasos()

  // Polígonos del nivel actual: el país por departamentos, o los municipios de un departamento.
  const zonas = useMemo<Zonas | undefined>(() => {
    if (!depto) return departamentos.data
    if (!municipios.data) return undefined
    return {
      type: 'FeatureCollection',
      features: municipios.data.features.filter((f) => f.properties.cod_depto === depto.cod),
    }
  }, [depto, departamentos.data, municipios.data])

  const valores = depto ? casos.data?.municipios : casos.data?.departamentos
  const cortes = useMemo<[number, number]>(
    () => cortesTerciles((zonas?.features ?? []).map((f) => valores?.[f.properties.cod] ?? 0)),
    [zonas, valores],
  )
  const nivelZona = (cod: string): Nivel => nivelDe(valores?.[cod], cortes)

  const ranking = useMemo(
    () =>
      (zonas?.features ?? [])
        .map((f) => ({ ...f.properties, casos: valores?.[f.properties.cod] ?? 0 }))
        .sort((a, b) => b.casos - a.casos)
        .slice(0, 10),
    [zonas, valores],
  )

  const rangos: Record<Nivel, string> = {
    bajo: `menos de ${numero.format(cortes[0])} casos`,
    medio: `${numero.format(cortes[0])} a ${numero.format(Math.max(cortes[0], cortes[1] - 1))} casos`,
    alto: `${numero.format(cortes[1])} casos o más`,
    sin_datos: 'sin casos notificados',
  }

  const volver = () => {
    setDepto(null)
    setElegida(null)
  }
  const error = departamentos.error ?? municipios.error ?? casos.error
  const cargando = !zonas || !casos.data

  return (
    <section>
      <h1>Mapa y ranking de prioridad</h1>
      <p className="aviso">
        <strong>Dato provisional:</strong> casos de dengue notificados en {casos.data?.anio ?? 2024} (SIVIGILA, INS).
        No es el riesgo predicho por el modelo. Los niveles son terciles de las zonas que se ven en el mapa.
      </p>

      <p className="migas">
        {depto ? (
          <>
            <button type="button" onClick={volver}>← Colombia</button> / <strong>{depto.nombre}</strong>
          </>
        ) : (
          <strong>Colombia · haz clic en un departamento para ver sus municipios</strong>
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
              {!cargando && (
                <>
                  <Encuadrar zonas={zonas} />
                  <GeoJSON
                    // La capa de Leaflet no se actualiza sola: la clave fuerza a recrearla al cambiar de nivel.
                    key={`${depto?.cod ?? 'pais'}-${cortes.join('-')}`}
                    data={zonas}
                    style={(f) => ({
                      ...BORDE,
                      fillColor: rellenoDe(nivelZona((f!.properties as PropsZona).cod)),
                      fillOpacity: 0.9,
                    })}
                    onEachFeature={(f, capa) => {
                      const p = f.properties as PropsZona
                      const forma = capa as L.Path
                      capa.bindTooltip(`${p.nombre}: ${NIVELES[nivelZona(p.cod)].texto}`, { sticky: true })
                      capa.on({
                        mouseover: () => forma.setStyle(BORDE_ACTIVO).bringToFront(),
                        mouseout: () => forma.setStyle(BORDE),
                        // En el país, el clic baja al departamento; dentro de él, abre la ficha del municipio.
                        click: () => (depto ? setElegida(p) : setDepto(p)),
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

          <ul className="leyenda" aria-label={`Leyenda: casos de ${casos.data?.anio ?? ''}`}>
            {ORDEN_NIVELES.map((n) => (
              <li key={n}>
                <span className={`muestra${n === 'sin_datos' ? ' muestra-trama' : ''}`} style={{ backgroundColor: NIVELES[n].color }} />
                <strong>{NIVELES[n].texto}</strong>
                <small>{rangos[n]}</small>
              </li>
            ))}
          </ul>
        </div>

        <aside className="lado">
          {elegida ? (
            <div className="ficha">
              <h2>{elegida.nombre}</h2>
              <p>
                Nivel: <strong>{NIVELES[nivelZona(elegida.cod)].texto}</strong>
              </p>
              <p>
                Casos {casos.data?.anio}: {numero.format(valores?.[elegida.cod] ?? 0)}
              </p>
              <p>Código DIVIPOLA: {elegida.cod}</p>
              <p>Fecha del dato: {casos.data?.fecha_dato}</p>
            </div>
          ) : (
            depto && <p className="pista">Haz clic en un municipio para ver su ficha.</p>
          )}

          <h2>Con más casos</h2>
          {cargando ? (
            <p>Cargando…</p>
          ) : (
            <ol className="ranking">
              {ranking.map((z) => (
                <li key={z.cod}>
                  <span className={`punto${nivelZona(z.cod) === 'sin_datos' ? ' muestra-trama' : ''}`} style={{ backgroundColor: NIVELES[nivelZona(z.cod)].color }} />
                  <span className="nombre">{z.nombre}</span>
                  <span className="cifra">{numero.format(z.casos)}</span>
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
