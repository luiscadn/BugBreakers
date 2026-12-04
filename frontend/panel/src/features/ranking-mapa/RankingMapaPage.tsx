import { MapContainer, TileLayer } from 'react-leaflet'

// Centro aproximado de Colombia.
const CENTRO: [number, number] = [4.6, -74.1]

export default function RankingMapaPage() {
  return (
    <section>
      <h1>Mapa de riesgo y ranking de prioridad</h1>
      <MapContainer center={CENTRO} zoom={5} className="mapa">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
      </MapContainer>
    </section>
  )
}
