import { useEffect, useMemo, useState } from 'react'
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import {
  MINIMO_GRUPO,
  useCasos,
  useComunas,
  useDepartamentos,
  useMunicipios,
  useRiesgo,
  useSenales,
  type PropsZona,
  type ValorZona,
  type Zonas,
} from './datosMapa'
import { CAPAS, formato, porcentaje, type Capa } from './capas'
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
// Colombia con margen (incluye San Andrés): el mapa no se aleja ni se sale de aquí.
const LIMITES: [[number, number], [number, number]] = [[-7, -86], [16, -62]]
const BORDE = { color: '#FFFFFF', weight: 1.2, opacity: 1 }
const BORDE_ACTIVO = { color: '#16404A', weight: 3, opacity: 1 }

type Valores = Record<string, number | undefined>

const filtrar = (zonas: Zonas | undefined, cumple: (p: PropsZona) => boolean): Zonas | undefined =>
  zonas && { type: 'FeatureCollection', features: zonas.features.filter((f) => cumple(f.properties)) }

const porCodigo = (valores: ValorZona[] | undefined): Record<string, ValorZona> =>
  Object.fromEntries((valores ?? []).map((v) => [v.cod, v]))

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
  const [capaElegida, setCapaElegida] = useState<Capa | null>(null)

  const departamentos = useDepartamentos()
  const municipios = useMunicipios(depto !== null)
  const comunas = useComunas(depto !== null)
  const apiPais = useRiesgo(null)
  const apiDepto = useRiesgo(depto?.cod ?? null, depto !== null)
  const archivo = useCasos()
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

  // Respuesta de la API para el nivel que se ve (país o departamento) y, aparte, la de los municipios
  // del departamento, que alimenta la ficha del municipio también cuando se está en sus comunas.
  const consulta = depto ? apiDepto : apiPais
  const respuesta = consulta.data
  const apiNivel = useMemo(() => porCodigo(respuesta?.valores), [respuesta])
  const apiMunicipios = useMemo(() => porCodigo(apiDepto.data?.valores), [apiDepto.data])
  const hayApi = (respuesta?.valores.length ?? 0) > 0
  const hayPrediccion = hayApi && respuesta!.valores.some((v) => v.probabilidad !== null)
  const hayCasos = hayApi && respuesta!.casos_hasta !== null
  const hayIncidencia = hayCasos && respuesta!.valores.some((v) => v.incidencia_100k !== null)
  const esperandoApi = consulta.isPending

  // Capas que se pueden pintar en este nivel. Con el modelo falso, el riesgo va al final: no distingue zonas.
  const capas = useMemo<Capa[]>(() => {
    if (enComunas) return ['poblacion', 'senales']
    const lista: Capa[] = []
    if (hayPrediccion && !respuesta!.simulado) lista.push('riesgo', 'comparado')
    if (hayCasos) lista.push('casos')
    if (hayIncidencia) lista.push('incidencia')
    if (hayPrediccion && respuesta!.simulado) lista.push('riesgo')
    return lista.length ? lista : ['archivo']
  }, [enComunas, hayPrediccion, hayCasos, hayIncidencia, respuesta])
  const capa = capaElegida && capas.includes(capaElegida) ? capaElegida : capas[0]
  const infoCapa = CAPAS[capa]

  // Valor numérico de cada zona en la capa activa.
  const valores = useMemo<Valores | undefined>(() => {
    const cods = (zonas?.features ?? []).map((f) => f.properties)
    switch (capa) {
      case 'riesgo':
      case 'comparado':
        return Object.fromEntries(cods.map((p) => [p.cod, apiNivel[p.cod]?.probabilidad ?? undefined]))
      case 'casos':
        return Object.fromEntries(cods.map((p) => [p.cod, apiNivel[p.cod]?.casos_4s ?? undefined]))
      case 'incidencia':
        return Object.fromEntries(cods.map((p) => [p.cod, apiNivel[p.cod]?.incidencia_100k ?? undefined]))
      case 'archivo':
        return depto ? archivo.data?.municipios : archivo.data?.departamentos
      case 'poblacion':
        return Object.fromEntries(cods.map((p) => [p.cod, p.personas ?? undefined]))
      case 'senales':
        return (
          senales.data &&
          Object.fromEntries(
            Object.entries(senales.data.comunas).map(([cod, s]) => {
              const total = s.reportes_7d + s.tests_7d
              return [cod, total < MINIMO_GRUPO ? undefined : total] // menos de 5: no se muestra
            }),
          )
        )
    }
  }, [capa, zonas, apiNivel, depto, archivo.data, senales.data])

  const cortes = useMemo(
    () => cortesTerciles((zonas?.features ?? []).map((f) => valores?.[f.properties.cod] ?? 0)),
    [zonas, valores],
  )
  const nivelZona = (cod: string): Nivel =>
    capa === 'riesgo' ? (apiNivel[cod]?.nivel_riesgo ?? 'sin_datos') : nivelDe(valores?.[cod], cortes)
  const esProbabilidad = capa === 'riesgo' || capa === 'comparado'
  const textoValor = (valor: number) => (esProbabilidad ? porcentaje(valor) : formato(valor, capa))
  const textoNivel = (n: Nivel) => (n === 'sin_datos' ? infoCapa.sinDatos : NIVELES[n].texto)
  const rangos: Record<Nivel, string> =
    capa === 'riesgo'
      ? { bajo: 'según el Modelo A', medio: 'según el Modelo A', alto: 'según el Modelo A', sin_datos: '' }
      : {
          bajo: `menos de ${textoValor(cortes[0])} ${infoCapa.unidad}`,
          medio: `de ${textoValor(cortes[0])} a menos de ${textoValor(cortes[1])}`,
          alto: `${textoValor(cortes[1])} ${infoCapa.unidad} o más`,
          sin_datos: '',
        }
  const textoZona = (cod: string) => {
    const valor = valores?.[cod]
    const detalle = valor === undefined ? '' : ` · ${textoValor(valor)}${infoCapa.unidad ? ` ${infoCapa.unidad}` : ''}`
    return `${textoNivel(nivelZona(cod))}${detalle}`
  }
  const bordeDe = (cod: string) => (cod === elegida?.cod ? BORDE_ACTIVO : BORDE)

  const zonasPorNivel = useMemo(() => {
    const cuenta: Record<Nivel, number> = { bajo: 0, medio: 0, alto: 0, sin_datos: 0 }
    for (const f of zonas?.features ?? []) cuenta[nivelZona(f.properties.cod)] += 1
    return cuenta
    // nivelZona depende de capa, valores, cortes y apiNivel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zonas, capa, valores, cortes, apiNivel])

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

  const error = departamentos.error ?? municipios.error ?? comunas.error ?? archivo.error ?? senales.error
  const cargando = !zonas || !valores || (esperandoApi && !enComunas)
  const hasta = respuesta?.casos_hasta
  const periodoCasos = hasta ? `${hasta.semanas} semanas, hasta la ${hasta.semana} de ${hasta.anio}` : ''

  const titulos: Record<Capa, string> = {
    riesgo: `Riesgo de brote · semana ${respuesta?.semana ?? '–'} de ${respuesta?.anio ?? '–'}`,
    comparado: `Riesgo comparado entre las zonas visibles · semana ${respuesta?.semana ?? '–'} de ${respuesta?.anio ?? '–'}`,
    casos: `Casos de dengue notificados (${periodoCasos})`,
    incidencia: `Casos por 100 mil habitantes (${periodoCasos})`,
    archivo: `Casos de dengue notificados en ${archivo.data?.anio ?? ''}`,
    poblacion: 'Población expuesta · personas que viven en cada zona (Censo 2018)',
    senales: 'Señales de la comunidad en 7 días',
  }
  const capaSimulada = infoCapa.simulada || (capa === 'riesgo' && respuesta?.simulado)

  // Ficha: el municipio sale de la API (o del archivo de respaldo); la comuna, de su polígono y de las señales.
  const esComuna = elegida?.cod.includes('-') ?? false
  const datoMunicipio = elegida && !esComuna ? apiMunicipios[elegida.cod] : undefined
  const senalElegida = elegida && (esComuna ? senales.data?.comunas : senales.data?.municipios)?.[elegida.cod]
  const senalOculta = senalElegida ? senalElegida.reportes_7d + senalElegida.tests_7d < MINIMO_GRUPO : false

  return (
    <section>
      <h1>Mapa y ranking de prioridad</h1>

      {capa === 'archivo' && !esperandoApi && (
        <p className="aviso">
          <strong>Sin conexión con la API:</strong> el mapa muestra los casos de dengue de {archivo.data?.anio}{' '}
          guardados en el panel (SIVIGILA, INS). No es el riesgo predicho por el modelo.
        </p>
      )}
      {capa === 'riesgo' && respuesta?.simulado && (
        <p className="aviso">
          <Simulado /> <strong>Predicción de prueba:</strong> el Modelo A aún no está cargado y todas las zonas
          reciben la misma probabilidad. Usa las capas de casos mientras tanto.
        </p>
      )}
      {enComunas && (
        <p className="aviso">
          <strong>Por debajo del municipio no hay riesgo predicho ni casos públicos.</strong> Este nivel muestra
          cuánta gente vive en cada zona y las señales de la app, no dónde habrá dengue.
          {capa === 'senales' && (
            <>
              {' '}
              <Simulado /> Los reportes y cuestionarios son datos ficticios de demostración.
            </>
          )}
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

      {capas.length > 1 && (
        <div className="capas" role="group" aria-label="Dato que se pinta en el mapa">
          {capas.map((c) => (
            <button key={c} type="button" aria-pressed={c === capa} onClick={() => setCapaElegida(c)}>
              {CAPAS[c].boton}
            </button>
          ))}
        </div>
      )}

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
            <MapContainer center={CENTRO} zoom={5} zoomSnap={0.25} minZoom={4.5} maxBounds={LIMITES} maxBoundsViscosity={0.8} className="mapa">
              {/* Fondo de OpenStreetMap, aclarado con CSS, para que el mapa no quede flotando. */}
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={19}
              />
              {!cargando && (
                <>
                  <Encuadrar zonas={zonas} />
                  <GeoJSON
                    // La capa de Leaflet no se actualiza sola: la clave fuerza a recrearla al cambiar nivel o capa.
                    key={`${ciudad?.cod ?? depto?.cod ?? 'pais'}-${capa}-${cortes.join('-')}-${elegida?.cod ?? ''}`}
                    data={zonas}
                    style={(f) => ({
                      ...bordeDe((f!.properties as PropsZona).cod),
                      fillColor: rellenoDe(nivelZona((f!.properties as PropsZona).cod)),
                      fillOpacity: 0.9,
                    })}
                    onEachFeature={(f, capaLeaflet) => {
                      const p = f.properties as PropsZona
                      const forma = capaLeaflet as L.Path
                      capaLeaflet.bindTooltip(`${p.nombre}: ${textoZona(p.cod)}`, { sticky: true })
                      if (p.cod === elegida?.cod) forma.bringToFront()
                      capaLeaflet.on({
                        mouseover: () => forma.setStyle(BORDE_ACTIVO).bringToFront(),
                        mouseout: () => forma.setStyle(bordeDe(p.cod)),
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
            {titulos[capa]} {capaSimulada && <Simulado />}
          </p>
          <ul className="leyenda">
            {ORDEN_NIVELES.map((n) => (
              <li key={n}>
                <span className={`muestra${n === 'sin_datos' ? ' muestra-trama' : ''}`} style={{ backgroundColor: NIVELES[n].color }} />
                <strong>{textoNivel(n)}</strong>
                <small>{rangos[n]}</small>
                {!cargando && <small>{zonasPorNivel[n]} {zonasPorNivel[n] === 1 ? 'zona' : 'zonas'}</small>}
              </li>
            ))}
          </ul>
          {capa === 'comparado' && (
            <p className="pista">
              Compara las zonas entre sí: el tercio con mayor probabilidad de brote sale en «Alto», el del medio en
              «Moderado» y el menor en «Bajo». No son los niveles del modelo, que se ven en «Riesgo de brote»; sirve
              para decidir por dónde empezar cuando casi todas las zonas caen en el mismo nivel.
            </p>
          )}
          {respuesta?.fecha_dato && !enComunas && capa === 'riesgo' && (
            <p className="pista">
              Probabilidad de que el municipio tenga un brote en las 2 a 4 semanas siguientes. Es una estimación con
              datos públicos, no una declaración oficial de brote. Modelo {respuesta.version_modelo}, cargado el{' '}
              {respuesta.fecha_dato}.
              {zonasPorNivel.sin_datos > 0 && ' Las zonas con trama no tienen predicción: el modelo no las cubre todavía.'}
            </p>
          )}
        </div>

        <aside className="lado">
          {elegida && esComuna && (
            <div className="ficha">
              <h2>{elegida.nombre}</h2>
              <p>{elegida.tipo} de {ciudad?.nombre}</p>
              <p>
                Población: {elegida.personas != null ? `${formato(elegida.personas)} personas` : 'sin dato'}{' '}
                <small>(Censo 2018)</small>
              </p>
              {elegida.viviendas != null && <p>Viviendas: {formato(elegida.viviendas)}</p>}
              {elegida.densidad_km2 != null && <p>Densidad: {formato(elegida.densidad_km2)} personas por km²</p>}
              {senalElegida && !senalOculta ? (
                <>
                  <p>Reportes en 7 días: {formato(senalElegida.reportes_7d)} <Simulado /></p>
                  <p>Cuestionarios de síntomas: {formato(senalElegida.tests_7d)} <Simulado /></p>
                  <p>Con recomendación de prueba: {formato(senalElegida.tests_recomendacion_7d)} <Simulado /></p>
                </>
              ) : (
                <p>Señales de la app: pocos datos (menos de {MINIMO_GRUPO})</p>
              )}
              <p className="pista">No hay riesgo predicho por comuna: el riesgo se estima por municipio.</p>
            </div>
          )}
          {elegida && !esComuna && (
            <div className="ficha">
              <h2>{elegida.nombre}</h2>
              {datoMunicipio ? (
                <>
                  <p>
                    Riesgo de brote: <strong>{NIVELES[datoMunicipio.nivel_riesgo].texto}</strong>{' '}
                    {apiDepto.data?.simulado && <Simulado />}
                  </p>
                  <p>
                    Probabilidad de brote:{' '}
                    {datoMunicipio.probabilidad != null ? porcentaje(datoMunicipio.probabilidad) : 'sin predicción'}
                  </p>
                  <p>
                    Casos recientes: {datoMunicipio.casos_4s != null ? formato(datoMunicipio.casos_4s) : 'sin dato'}{' '}
                    <small>({periodoCasos || 'sin fecha'})</small>
                  </p>
                  {datoMunicipio.incidencia_100k != null && (
                    <p>Por 100 mil habitantes: {formato(datoMunicipio.incidencia_100k, 'incidencia')}</p>
                  )}
                  <p>Fecha de la predicción: {apiDepto.data?.fecha_dato ?? 'sin predicción'}</p>
                </>
              ) : (
                <>
                  <p>Probabilidad de brote: sin conexión con la API</p>
                  <p>
                    Casos {archivo.data?.anio}: {formato(archivo.data?.municipios[elegida.cod] ?? 0)}
                  </p>
                  <p>
                    Casos recientes: {formato(archivo.data?.casos_4s.municipios[elegida.cod] ?? 0)}{' '}
                    <small>({archivo.data?.semanas_4s})</small>
                  </p>
                  <p>Fecha del dato: {archivo.data?.fecha_dato}</p>
                </>
              )}
              {senalElegida && !senalOculta && (
                <p>
                  Señales de la app en 7 días: {formato(senalElegida.reportes_7d)} reportes y{' '}
                  {formato(senalElegida.tests_7d)} cuestionarios <Simulado />
                </p>
              )}
              <p>Código DIVIPOLA: {elegida.cod}</p>
              <p>
                <Link to={`/municipio/${elegida.cod}`}>Ver la serie del municipio →</Link>
              </p>
            </div>
          )}
          {!elegida && depto && (
            <p className="pista">
              Haz clic en un municipio para ver su ficha. Las ciudades con comunas o localidades abren ese nivel.
            </p>
          )}

          <h2>
            Las 10 primeras · {infoCapa.boton.toLocaleLowerCase('es')} {capaSimulada && <Simulado />}
          </h2>
          {cargando ? (
            <p>Cargando…</p>
          ) : ranking.length === 0 ? (
            <p className="pista">Ninguna zona tiene dato en esta capa.</p>
          ) : (
            <ol className="ranking">
              {ranking.map((z) => (
                <li key={z.cod}>
                  <button type="button" onClick={() => alHacerClic(z)} aria-current={z.cod === elegida?.cod}>
                    <span className="punto" style={{ backgroundColor: NIVELES[nivelZona(z.cod)].color }} />
                    <span className="nombre">{z.nombre}</span>
                    <span className="cifra">{textoValor(z.valor!)}</span>
                    <span className="etiqueta">{NIVELES[nivelZona(z.cod)].texto}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </section>
  )
}
