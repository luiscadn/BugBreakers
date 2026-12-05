import L from 'leaflet'
import type { Feature, FeatureCollection } from 'geojson'
import { useEffect, useMemo, useState } from 'react'
import { GeoJSON, MapContainer, TileLayer } from 'react-leaflet'
import { titulo } from '../../api/municipios'
import { Aviso } from '../../components/Avisos'
import { fechaLarga } from '../../components/formato'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { etiquetaNivel } from '../../components/Semaforo'
import { useEnLinea } from '../../components/useEnLinea'
import { useApp } from '../../state/AppState'
import type { NivelRiesgo as NivelLugar } from '../../services'

const COLOR: Record<NivelLugar, string> = { bajo: '#15803d', medio: '#d97706', alto: '#b91c1c' }
const FORMA: Record<NivelLugar, string> = { bajo: '●', medio: '▲', alto: '■' }

type Props = { cod_mpio: string; cod_dpto: string; nombre: string }

export default function MapaDepartamento() {
  const { municipio, paquete } = useApp()
  const enLinea = useEnLinea()
  const [datos, setDatos] = useState<FeatureCollection | null>(null)
  const [error, setError] = useState(false)

  const dpto = municipio?.cod.slice(0, 2)
  useEffect(() => {
    if (!dpto) return
    setDatos(null); setError(false)
    fetch(`${import.meta.env.BASE_URL}geo/municipios.geojson`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<FeatureCollection> })
      .then((g) => setDatos({ ...g, features: g.features.filter((f) => (f.properties as Props).cod_dpto === dpto) }))
      .catch(() => setError(true))
  }, [dpto])

  const nivel = paquete?.prediccion_vigente?.nivel ?? null
  const limites = useMemo(() => (datos ? L.geoJSON(datos).getBounds() : null), [datos])

  const estilo = (f?: Feature) => {
    const esMio = (f?.properties as Props | undefined)?.cod_mpio === municipio?.cod
    return esMio
      ? { color: '#0f172a', weight: 3, fillColor: nivel ? COLOR[nivel] : '#64748b', fillOpacity: 0.75 }
      : { color: '#64748b', weight: 1, fillColor: '#e2e8f0', fillOpacity: 0.6 }
  }

  return (
    <RequiereMunicipio>
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold">Mapa de {municipio ? titulo(municipio.depto) : 'tu departamento'}</h1>
        {error && <Aviso tipo="error">No pudimos cargar el mapa. Intenta de nuevo con internet.</Aviso>}
        {!enLinea && <Aviso tipo="alerta">Sin internet no se ve el fondo del mapa, pero sí tu municipio resaltado.</Aviso>}
        {!datos && !error && <p role="status">Cargando mapa…</p>}

        {datos && limites && (
          <div className="h-80 overflow-hidden rounded-2xl border border-slate-300" role="region" aria-label={`Mapa de ${municipio ? titulo(municipio.depto) : ''}`}>
            <MapContainer bounds={limites} className="h-full w-full" scrollWheelZoom={false}>
              {enLinea && <TileLayer attribution="© OpenStreetMap" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" opacity={0.6} />}
              <GeoJSON key={`${municipio?.cod}-${nivel}`} data={datos} style={estilo}
                onEachFeature={(f, capa) => {
                  const p = f.properties as Props
                  capa.bindTooltip(titulo(p.nombre), { sticky: true })
                }} />
            </MapContainer>
          </div>
        )}

        <section className="tarjeta space-y-1" aria-label="Tu municipio">
          <p className="text-sm text-slate-600">Tu municipio</p>
          <p className="text-xl font-bold">{municipio && titulo(municipio.nombre)}</p>
          {nivel && paquete?.prediccion_vigente ? (
            <>
              <p className="text-lg font-bold" role="status"><span aria-hidden="true">{FORMA[nivel]} </span>{etiquetaNivel(nivel)}</p>
              <p className="text-sm text-slate-600">Dato del {fechaLarga(paquete.prediccion_vigente.emitida_en)}.</p>
            </>
          ) : <p className="text-slate-700">Aún no hay una predicción para tu municipio.</p>}
        </section>

        <section className="tarjeta text-sm" aria-label="Leyenda">
          <h2 className="font-bold">Leyenda</h2>
          <ul className="mt-1 space-y-1">
            <li><span aria-hidden="true" style={{ color: COLOR.bajo }}>●</span> Riesgo bajo</li>
            <li><span aria-hidden="true" style={{ color: COLOR.medio }}>▲</span> Riesgo moderado</li>
            <li><span aria-hidden="true" style={{ color: COLOR.alto }}>■</span> Riesgo alto</li>
            <li><span aria-hidden="true" className="text-slate-400">○</span> Otros municipios: sin datos en esta vista</li>
          </ul>
          <p className="mt-2 text-slate-600">El riesgo se estima por municipio. Es una estimación con datos públicos, no una declaración oficial de brote.</p>
        </section>
      </div>
    </RequiereMunicipio>
  )
}
