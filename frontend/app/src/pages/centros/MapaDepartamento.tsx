import L from 'leaflet'
import type { Feature, FeatureCollection } from 'geojson'
import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, GeoJSON, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { Link } from 'react-router-dom'
import { titulo } from '../../api/municipios'
import EstadoVacio from '../../components/EstadoVacio'
import { fechaLarga } from '../../components/formato'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { infoNivel, type NivelAnillos } from '../../components/riesgo'
import { TEXTOS } from '../../components/Avisos'
import { useEnLinea } from '../../components/useEnLinea'
import { useApp } from '../../state/AppState'
import { riesgoComparado, TEXTO_GRUPO, type GrupoComparado } from '../../api/riesgoComparado'
import { riesgoDepartamento, type RiesgoDepartamento } from '../../api/riesgoDepartamento'

// Paleta cartográfica de DESIGN.md.
const RELLENO: Record<NivelAnillos, string> = { bajo: '#A8D5BA', medio: '#F4D35E', alto: '#D95335', sin_datos: '#D5DBDE' }
const ID_PATRON = 'patron-sin-datos'
// El riesgo comparado usa la misma rampa: el tercio de mayor riesgo va con el color de "alto".
const NIVEL_DE_GRUPO: Record<GrupoComparado, NivelAnillos> = { menor: 'bajo', medio: 'medio', mayor: 'alto' }
const MUESTRAS_COMPARADO: { nivel: NivelAnillos; palabra: string }[] = [
  { nivel: 'alto', palabra: 'Entre los de mayor riesgo del departamento' },
  { nivel: 'medio', palabra: 'En el grupo del medio' },
  { nivel: 'bajo', palabra: 'Entre los de menor riesgo del departamento' },
  { nivel: 'sin_datos', palabra: 'Sin datos en esta vista' },
]

type Props = { cod_mpio: string; cod_dpto: string; nombre: string }

/** Inserta en el SVG de Leaflet el patrón diagonal de "sin datos" (el color nunca va solo). */
function PatronSinDatos() {
  const mapa = useMap()
  useEffect(() => {
    const NS = 'http://www.w3.org/2000/svg'
    const poner = () => {
      // El renderer SVG de Leaflet crea su contenedor al pintar el primer polígono.
      const svg = mapa.getPane('overlayPane')?.querySelector('svg')
      if (!svg || svg.querySelector(`#${ID_PATRON}`)) return
      const defs = document.createElementNS(NS, 'defs')
      const patron = document.createElementNS(NS, 'pattern')
      patron.setAttribute('id', ID_PATRON)
      patron.setAttribute('width', '8')
      patron.setAttribute('height', '8')
      patron.setAttribute('patternUnits', 'userSpaceOnUse')
      patron.setAttribute('patternTransform', 'rotate(45)')
      const fondo = document.createElementNS(NS, 'rect')
      fondo.setAttribute('width', '8'); fondo.setAttribute('height', '8'); fondo.setAttribute('fill', RELLENO.sin_datos)
      const raya = document.createElementNS(NS, 'rect')
      raya.setAttribute('width', '2'); raya.setAttribute('height', '8'); raya.setAttribute('fill', '#8A979B')
      patron.append(fondo, raya)
      defs.append(patron)
      svg.prepend(defs)
    }
    poner()
    mapa.on('layeradd', poner)
    return () => { mapa.off('layeradd', poner) }
  }, [mapa])
  return null
}

const MUESTRAS: { nivel: NivelAnillos; palabra: string }[] = [
  { nivel: 'bajo', palabra: 'Riesgo bajo' },
  { nivel: 'medio', palabra: 'Riesgo moderado' },
  { nivel: 'alto', palabra: 'Riesgo alto' },
  { nivel: 'sin_datos', palabra: 'Sin datos en esta vista' },
]

function Muestra({ nivel }: { nivel: NivelAnillos }) {
  const sin = nivel === 'sin_datos'
  return (
    <span aria-hidden="true" className="muestra-nivel text-petroleo"
      style={sin
        ? { backgroundImage: `repeating-linear-gradient(45deg, ${RELLENO.sin_datos} 0 3px, #8A979B 3px 5px)` }
        : { backgroundColor: RELLENO[nivel] }}>
      {sin ? '' : infoNivel(nivel).simbolo}
    </span>
  )
}

export default function MapaDepartamento() {
  const { municipio, paquete } = useApp()
  const enLinea = useEnLinea()
  const [datos, setDatos] = useState<FeatureCollection | null>(null)
  const [error, setError] = useState(false)
  const [intento, setIntento] = useState(0)

  const dpto = municipio?.cod.slice(0, 2)
  useEffect(() => {
    if (!dpto) return
    let vigente = true
    setDatos(null); setError(false)
    fetch(`${import.meta.env.BASE_URL}geo/municipios.geojson`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<FeatureCollection> })
      .then((g) => { if (vigente) setDatos({ ...g, features: g.features.filter((f) => (f.properties as Props).cod_dpto === dpto) }) })
      .catch(() => { if (vigente) setError(true) })
    return () => { vigente = false }
  }, [dpto, intento])

  // Riesgo de todos los municipios del departamento (API). Si falla, queda solo el tuyo (paquete offline).
  const [riesgo, setRiesgo] = useState<RiesgoDepartamento | null>(null)
  const [falloRiesgo, setFalloRiesgo] = useState(false)
  useEffect(() => {
    if (!dpto) return
    const control = new AbortController()
    setRiesgo(null); setFalloRiesgo(false)
    riesgoDepartamento(dpto, control.signal)
      .then(setRiesgo)
      .catch(() => { if (!control.signal.aborted) setFalloRiesgo(true) })
    return () => control.abort()
  }, [dpto, intento])

  const prediccion = paquete?.prediccion_vigente ?? null
  // Si el paquete del municipio aún no trae estimación, sirve la del departamento que acaba de llegar de la API.
  const mio = municipio ? riesgo?.porCod[municipio.cod] : undefined
  const nivel: NivelAnillos = prediccion?.nivel ?? mio?.nivel ?? 'sin_datos'
  const fechaMia = prediccion?.emitida_en ?? (mio ? riesgo?.fechaDato : null) ?? null
  const limites = useMemo(() => (datos ? L.geoJSON(datos).getBounds() : null), [datos])
  const nombreDpto = municipio ? titulo(municipio.depto) : 'tu departamento'

  // El modelo pone a casi todos los municipios en el mismo nivel. Por eso el color compara los municipios del
  // departamento entre sí (tercios por probabilidad). Si no hay con qué comparar, vuelve al nivel del modelo.
  const comparado = useMemo(() => (riesgo ? riesgoComparado(riesgo.porCod) : null), [riesgo])
  // Municipio tocado en el mapa; al entrar es el de la persona.
  const [tocado, setTocado] = useState<string | null>(null)
  const elegido = tocado ?? municipio?.cod ?? null
  useEffect(() => setTocado(null), [municipio?.cod])
  const nombres = useMemo(
    () => Object.fromEntries((datos?.features ?? []).map((f) => [(f.properties as Props).cod_mpio, (f.properties as Props).nombre])),
    [datos],
  )

  const nivelDe = (cod: string): NivelAnillos => {
    const r = riesgo?.porCod[cod]
    if (r) return r.nivel
    return cod === municipio?.cod ? nivel : 'sin_datos'
  }

  /** Color del mapa: tercio del departamento si se puede comparar; si no, el nivel del modelo. */
  const colorDe = (cod: string): NivelAnillos => {
    const g = comparado?.grupo[cod]
    return g ? NIVEL_DE_GRUPO[g] : nivelDe(cod)
  }
  /** "puesto 5 de 42", o null si no hay comparación para ese municipio. */
  const puestoDe = (cod: string) => (comparado?.puesto[cod] ? `puesto ${comparado.puesto[cod]} de ${comparado.total}` : null)

  const estilo = (f?: Feature) => {
    const p = f?.properties as Props | undefined
    const n = p ? colorDe(p.cod_mpio) : 'sin_datos'
    const esMio = p?.cod_mpio === municipio?.cod
    const esElegido = p?.cod_mpio === elegido
    return {
      color: esMio || esElegido ? '#103E43' : '#FFFFFF',
      weight: esMio ? 3 : esElegido ? 2.5 : 1.2,
      dashArray: esElegido && !esMio ? '5 4' : undefined,
      fillColor: n === 'sin_datos' ? `url(#${ID_PATRON})` : RELLENO[n],
      fillOpacity: 1,
    }
  }

  // Alternativa tabular: de mayor a menor probabilidad; los que no tienen dato van al final, por nombre.
  const filas = useMemo(() => {
    const l = (datos?.features ?? []).map((f) => f.properties as Props)
    const p = (cod: string) => riesgo?.porCod[cod]?.probabilidad ?? -1
    return l.sort((a, b) => p(b.cod_mpio) - p(a.cod_mpio) || a.nombre.localeCompare(b.nombre))
  }, [datos, riesgo])
  const hayRiesgo = riesgo !== null && Object.keys(riesgo.porCod).length > 0

  return (
    <RequiereMunicipio>
      <div className="space-y-6">
        <header className="space-y-2">
          <h1>Mapa de {nombreDpto}</h1>
          {municipio && comparado?.grupo[municipio.cod] ? (
            <p role="status" className="text-h3 text-petroleo">
              {titulo(municipio.nombre)} está {TEXTO_GRUPO[comparado.grupo[municipio.cod]]} de {nombreDpto}: {puestoDe(municipio.cod)}.
            </p>
          ) : (
            <p className="text-petroleo-suave">Así se ve tu municipio frente a los demás del departamento.</p>
          )}
          {comparado && (
            <p className="text-aux text-petroleo-suave">
              El color compara los municipios del departamento entre sí. No dice que haya un brote. Toca un municipio para ver su dato.
            </p>
          )}
        </header>

        {error && (
          <EstadoVacio titulo="No pudimos cargar el mapa" icono="nube"
            accion={<button type="button" className="btn btn-secundario" onClick={() => setIntento((n) => n + 1)}>Reintentar</button>}>
            <p>{enLinea ? 'El archivo del mapa no respondió. Intenta de nuevo.' : 'Sin internet y sin el mapa guardado. Abre la app una vez con conexión para usarlo después sin internet.'}</p>
          </EstadoVacio>
        )}
        {!datos && !error && <p role="status" className="text-petroleo-suave">Cargando mapa…</p>}

        {datos && limites && (
          <>
            <div className="mapa-claro base-clara h-80" role="region" aria-label={`Mapa de ${nombreDpto}. Debajo hay una tabla con la misma información`}>
              {/* Mapa fijo: sin arrastre ni zoom, para que el dedo siga bajando por la página. Se toca un municipio para verlo. */}
              <MapContainer bounds={limites} boundsOptions={{ padding: [8, 8] }} className="h-full w-full" dragging={false} zoomControl={false}
                scrollWheelZoom={false} doubleClickZoom={false} touchZoom={false} boxZoom={false} keyboard={false} zoomSnap={0.1}>
                {enLinea && <TileLayer attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" opacity={0.55} />}
                <GeoJSON key={`${municipio?.cod}-${nivel}-${riesgo ? 'api' : 'local'}`} data={datos} style={estilo}
                  onEachFeature={(f, capa) => {
                    capa.on('click', () => setTocado((f.properties as Props).cod_mpio))
                  }} />
                {municipio && (
                  <CircleMarker center={[municipio.lat, municipio.lon]} radius={5} interactive={false}
                    pathOptions={{ color: '#FFFFFF', weight: 2, fillColor: '#103E43', fillOpacity: 1 }}>
                    <Tooltip permanent direction="top" offset={[0, -6]} className="rotulo-mi-municipio">Tu municipio</Tooltip>
                  </CircleMarker>
                )}
                <PatronSinDatos />
              </MapContainer>
            </div>
            {!enLinea && <p className="text-aux text-petroleo-suave">Sin internet no se ve el fondo del mapa. Los límites de los municipios sí.</p>}
            {elegido && elegido !== municipio?.cod && nombres[elegido] && (
              <div role="status" aria-live="polite" className="contenedor-info space-y-1">
                <p className="font-bold">{titulo(nombres[elegido])}</p>
                <p className="flex items-center gap-2">
                  <span aria-hidden="true" className="font-bold">{infoNivel(nivelDe(elegido)).simbolo}</span>
                  {infoNivel(nivelDe(elegido)).etiqueta}
                  {comparado?.grupo[elegido] && ` · ${TEXTO_GRUPO[comparado.grupo[elegido]]} (${puestoDe(elegido)})`}
                </p>
                <button type="button" className="min-h-tactil text-aux font-bold underline" onClick={() => setTocado(null)}>Volver a mi municipio</button>
              </div>
            )}
          </>
        )}

        <section aria-labelledby="titulo-muni" className="space-y-1">
          <h2 id="titulo-muni" className="text-h3">{municipio && titulo(municipio.nombre)}</h2>
          {prediccion || mio ? (
            <>
              <p role="status" className={`flex items-center gap-2 text-h2 font-display ${infoNivel(nivel).claseTexto}`}>
                <span aria-hidden="true">{infoNivel(nivel).simbolo}</span>{infoNivel(nivel).etiqueta}
              </p>
              <p className="text-aux text-petroleo-suave">{fechaMia && `Dato del ${fechaLarga(fechaMia)}. `}Mira las próximas 2 a 4 semanas.</p>
            </>
          ) : (
            <p className="text-petroleo-suave">Aún no hay una estimación para tu municipio. Abre la app con internet para descargarla.</p>
          )}
        </section>

        <section aria-labelledby="titulo-leyenda" className="space-y-3">
          <h2 id="titulo-leyenda" className="text-h3">Cómo leer el mapa</h2>
          <ul className="space-y-2">
            {(comparado ? MUESTRAS_COMPARADO : MUESTRAS).map((m) => (
              <li key={m.nivel} className="flex items-center gap-3">
                <Muestra nivel={m.nivel} />
                <span>{m.palabra}</span>
              </li>
            ))}
          </ul>
          {riesgo?.simulado && (
            <p className="text-aux font-bold text-petroleo">Datos de demostración: no son una estimación real.</p>
          )}
          {falloRiesgo && (
            <p role="status" className="text-aux text-petroleo">
              {enLinea
                ? 'No pudimos traer el riesgo de los demás municipios. Solo se ve el tuyo; los otros quedan sin datos.'
                : 'Sin internet solo vemos el riesgo de tu municipio; los otros quedan sin datos.'}
            </p>
          )}
          <p className="text-aux text-petroleo-suave">
            Fuente: Modelo A, con casos del SIVIGILA y clima de NASA POWER. El riesgo se estima por municipio para las próximas 2 a 4 semanas.
            {riesgo?.fechaDato && ` Dato del ${fechaLarga(riesgo.fechaDato)}.`} Tu municipio lleva el borde oscuro grueso y el rótulo «Tu municipio».
          </p>
        </section>

        {datos && (
          <details className="border-y border-petroleo/10">
            <summary className="flex min-h-[56px] cursor-pointer items-center text-label">Ver los municipios en una lista ({filas.length})</summary>
            <table className="mb-4 w-full text-left">
              <caption className="sr-only">Nivel de riesgo por municipio de {nombreDpto}</caption>
              <thead>
                <tr className="border-b border-petroleo/10 text-aux text-petroleo-suave">
                  <th scope="col" className="py-2 pr-2 font-bold">Municipio</th>
                  <th scope="col" className="py-2 font-bold">Nivel</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((p) => {
                  const n = nivelDe(p.cod_mpio)
                  const r = riesgo?.porCod[p.cod_mpio]
                  return (
                    <tr key={p.cod_mpio} className="border-b border-petroleo/10 last:border-0">
                      <th scope="row" className={`py-2 pr-2 ${p.cod_mpio === municipio?.cod ? 'font-bold' : 'font-normal'}`}>{titulo(p.nombre)}</th>
                      <td className="py-2 text-aux">
                        <span aria-hidden="true" className="mr-1 font-bold">{infoNivel(n).simbolo}</span>{infoNivel(n).etiqueta}
                        {puestoDe(p.cod_mpio) && <span className="text-petroleo-suave"> · {puestoDe(p.cod_mpio)}</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </details>
        )}

        <p className="contenedor-info">{TEXTOS.estimacion}</p>
        <Link to="/lugar" className="btn btn-primario">Evaluar mi entorno</Link>
      </div>
    </RequiereMunicipio>
  )
}
