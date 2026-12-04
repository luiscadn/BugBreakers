import { useEffect, useMemo, useState } from 'react'
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useCasos, useDepartamentos, useMunicipios, type PropsZona, type Zonas } from './datosMapa'
import { NIVELES, cortesTerciles, nivelDe, type Nivel } from './niveles'

const CENTRO: [number, number] = [4.6, -74.1]
const numero = new Intl.NumberFormat('es-CO')

function Encuadrar({ zonas }: { zonas: Zonas }) {
  const mapa = useMap()
  useEffect(() => {
    const limites = L.geoJSON(zonas).getBounds()
    if (limites.isValid()) mapa.fitBounds(limites, { padding: [16, 16] })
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

      {error && <p role="alert">Error: {error.message}. ¿Corriste scripts/preparar_mapa_demo.py?</p>}

      <div className="mapa-y-lado">
        <MapContainer center={CENTRO} zoom={5} className="mapa">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {!cargando && (
            <>
              <Encuadrar zonas={zonas} />
              <GeoJSON
                // La capa de Leaflet no se actualiza sola: la clave fuerza a recrearla al cambiar de nivel.
                key={`${depto?.cod ?? 'pais'}-${cortes.join('-')}`}
                data={zonas}
                style={(f) => ({
                  fillColor: NIVELES[nivelZona((f!.properties as PropsZona).cod)].color,
                  fillOpacity: 0.8,
                  color: '#52606d',
                  weight: 1,
                })}
                onEachFeature={(f, capa) => {
                  const p = f.properties as PropsZona
                  capa.bindTooltip(`${p.nombre}: ${NIVELES[nivelZona(p.cod)].texto}`, { sticky: true })
                  capa.on('click', () => {
                    // En el país, el clic baja al departamento; dentro de él, abre la ficha del municipio.
                    if (depto) setElegida(p)
                    else setDepto(p)
                  })
                }}
              />
            </>
          )}
        </MapContainer>

        <aside className="lado">
          <h2>Leyenda · casos {casos.data?.anio ?? ''}</h2>
          <ul className="leyenda">
            {(Object.keys(NIVELES) as Nivel[]).map((n) => (
              <li key={n}>
                <span className="muestra" style={{ background: NIVELES[n].color }} />
                {NIVELES[n].texto}
                {n === 'bajo' && ` (menos de ${numero.format(cortes[0])})`}
                {n === 'medio' && ` (${numero.format(cortes[0])} a ${numero.format(cortes[1] - 1)})`}
                {n === 'alto' && ` (${numero.format(cortes[1])} o más)`}
              </li>
            ))}
          </ul>

          {elegida && (
            <div className="ficha">
              <h2>{elegida.nombre}</h2>
              <p>
                Nivel: <strong>{NIVELES[nivelDe(casos.data?.[elegida.cod.length === 2 ? 'departamentos' : 'municipios'][elegida.cod], cortes)].texto}</strong>
              </p>
              <p>
                Casos {casos.data?.anio}:{' '}
                {numero.format(casos.data?.[elegida.cod.length === 2 ? 'departamentos' : 'municipios'][elegida.cod] ?? 0)}
              </p>
              <p>Código DIVIPOLA: {elegida.cod}</p>
              <p>Fecha del dato: {casos.data?.fecha_dato}</p>
            </div>
          )}

          <h2>Con más casos</h2>
          {cargando ? (
            <p>Cargando…</p>
          ) : (
            <ol className="ranking">
              {ranking.map((z) => (
                <li key={z.cod}>
                  {z.nombre} · {numero.format(z.casos)} · {NIVELES[nivelZona(z.cod)].texto}
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </section>
  )
}
