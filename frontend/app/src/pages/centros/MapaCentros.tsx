import L from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import icono from 'leaflet/dist/images/marker-icon.png'
import icono2x from 'leaflet/dist/images/marker-icon-2x.png'
import sombra from 'leaflet/dist/images/marker-shadow.png'
import type { Centro } from '../../services'

L.Icon.Default.mergeOptions({ iconUrl: icono, iconRetinaUrl: icono2x, shadowUrl: sombra })

function Ajustar({ puntos }: { puntos: [number, number][] }) {
  const mapa = useMap()
  useEffect(() => { if (puntos.length > 1) mapa.fitBounds(L.latLngBounds(puntos), { padding: [30, 30] }) }, [mapa, puntos])
  return null
}

export default function MapaCentros({ centros, yo }: { centros: Centro[]; yo: [number, number] | null }) {
  const con = centros.filter((c) => c.lat !== null && c.lon !== null)
  const puntos: [number, number][] = [...con.map((c) => [c.lat!, c.lon!] as [number, number]), ...(yo ? [yo] : [])]
  const centro = puntos[0] ?? [4.6, -74.1]
  return (
    <div className="h-72 overflow-hidden rounded-2xl border border-slate-300" role="region" aria-label="Mapa de centros de salud">
      <MapContainer center={centro} zoom={13} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer attribution="© OpenStreetMap" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Ajustar puntos={puntos} />
        {con.map((c) => (
          <Marker key={c.id} position={[c.lat!, c.lon!]}>
            <Popup><strong>{c.nombre}</strong><br />{c.direccion}</Popup>
          </Marker>
        ))}
        {yo && <Marker position={yo}><Popup>Tu zona aproximada</Popup></Marker>}
      </MapContainer>
    </div>
  )
}
