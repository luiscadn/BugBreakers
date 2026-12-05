import L from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import type { Centro } from '../../services'

// Marcadores propios (SVG inline): pin petróleo con punto turquesa; urgencias lleva una cruz blanca. Sin imágenes externas.
const PIN = (urgencias: boolean) => `
<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">
  <path d="M18 43S3 29.5 3 17.5a15 15 0 0130 0C33 29.5 18 43 18 43z" fill="#103E43" stroke="#fff" stroke-width="2"/>
  ${urgencias
    ? '<path d="M18 10v15M10.5 17.5h15" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
    : '<circle cx="18" cy="17.5" r="6.5" fill="#287C79" stroke="#fff" stroke-width="2"/>'}
</svg>`

const ICONO_CENTRO = (urgencias: boolean) =>
  L.divIcon({ className: 'marcador-centro', html: PIN(urgencias), iconSize: [36, 44], iconAnchor: [18, 43], popupAnchor: [0, -38] })

const ICONO_YO = L.divIcon({
  className: 'marcador-centro',
  html: '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="#287C79" fill-opacity=".25"/><circle cx="14" cy="14" r="7" fill="#287C79" stroke="#fff" stroke-width="3"/></svg>',
  iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -12],
})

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
    <div className="mapa-claro h-72" role="region" aria-label="Mapa de centros de salud. La lista de abajo tiene la misma información">
      <MapContainer center={centro} zoom={13} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer attribution="© OpenStreetMap" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Ajustar puntos={puntos} />
        {con.map((c) => (
          <Marker key={c.id} position={[c.lat!, c.lon!]} icon={ICONO_CENTRO(Boolean(c.tiene_urgencias))} keyboard={false}>
            <Popup><strong>{c.nombre}</strong>{c.direccion && <><br />{c.direccion}</>}</Popup>
          </Marker>
        ))}
        {yo && <Marker position={yo} icon={ICONO_YO} keyboard={false}><Popup>Tu zona aproximada</Popup></Marker>}
      </MapContainer>
    </div>
  )
}
