import L from 'leaflet'
import { useEffect, useMemo, useRef } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import type { Centro } from '../../services'

// Marcadores propios (SVG inline), pequeños y discretos: punto petróleo de 28 px; urgencias lleva una cruz blanca.
// El más cercano va más grande y en turquesa. Sin imágenes externas.
const PX = { normal: 28, cercano: 40 }

const PIN = (urgencias: boolean, cercano: boolean) => {
  const px = cercano ? PX.cercano : PX.normal
  const relleno = cercano ? '#287C79' : '#103E43'
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 28 28" aria-hidden="true">
  <circle cx="14" cy="14" r="11.5" fill="${relleno}" stroke="#fff" stroke-width="2"/>
  ${urgencias
    ? '<path d="M14 8v12M8 14h12" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'
    : '<circle cx="14" cy="14" r="4" fill="#fff"/>'}
</svg>`
}

// Solo hay 4 íconos posibles: se crean una vez y se reutilizan (antes se creaba uno por marcador en cada render).
const CACHE_ICONOS = new Map<string, L.DivIcon>()
const ICONO_CENTRO = (urgencias: boolean, cercano: boolean) => {
  const k = `${urgencias}-${cercano}`
  let i = CACHE_ICONOS.get(k)
  if (!i) {
    const px = cercano ? PX.cercano : PX.normal
    i = L.divIcon({
      className: 'marcador-centro', html: PIN(urgencias, cercano),
      iconSize: [px, px], iconAnchor: [px / 2, px / 2], popupAnchor: [0, -px / 2],
    })
    CACHE_ICONOS.set(k, i)
  }
  return i
}

const ICONO_YO = L.divIcon({
  className: 'marcador-centro',
  html: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="#287C79" fill-opacity=".25"/><circle cx="14" cy="14" r="6" fill="#287C79" stroke="#fff" stroke-width="3"/></svg>',
  iconSize: [24, 24], iconAnchor: [12, 12], popupAnchor: [0, -10],
})

/** Ajusta el zoom para que entren todos los centros (y tu zona). Solo cuando cambian los puntos, sin animación. */
function Ajustar({ puntos }: { puntos: [number, number][] }) {
  const mapa = useMap()
  const clave = puntos.map((p) => p.join(',')).join(';')
  const ultima = useRef('')
  useEffect(() => {
    if (clave === ultima.current) return
    ultima.current = clave
    if (puntos.length > 1) mapa.fitBounds(L.latLngBounds(puntos), { padding: [40, 40], maxZoom: 16, animate: false })
    else if (puntos.length === 1) mapa.setView(puntos[0], 15, { animate: false })
  }, [mapa, clave, puntos])
  return null
}

/** `cercanoId`: id del centro más cercano (el primero de la lista ordenada, si hay distancia). */
export default function MapaCentros({ centros, yo, cercanoId }: { centros: Centro[]; yo: [number, number] | null; cercanoId?: string | null }) {
  const con = useMemo(() => centros.filter((c) => c.lat !== null && c.lon !== null), [centros])
  const puntos = useMemo<[number, number][]>(() => [...con.map((c) => [c.lat!, c.lon!] as [number, number]), ...(yo ? [yo] : [])], [con, yo])
  const centro = puntos[0] ?? [4.6, -74.1]
  return (
    <div className="mapa-claro base-clara h-72" role="region" aria-label="Mapa de centros de salud. La lista de abajo tiene la misma información">
      <MapContainer center={centro} zoom={13} scrollWheelZoom={false} className="h-full w-full" preferCanvas>
        <TileLayer attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} opacity={0.75} />
        <Ajustar puntos={puntos} />
        {con.map((c) => {
          const cercano = c.id === cercanoId
          return (
            <Marker key={c.id} position={[c.lat!, c.lon!]} icon={ICONO_CENTRO(Boolean(c.tiene_urgencias), cercano)} zIndexOffset={cercano ? 1000 : 0} keyboard={false}>
              <Popup><strong>{c.nombre}</strong>{cercano && <><br />El más cercano</>}{c.direccion && <><br />{c.direccion}</>}</Popup>
            </Marker>
          )
        })}
        {yo && <Marker position={yo} icon={ICONO_YO} keyboard={false}><Popup>Tu zona aproximada</Popup></Marker>}
      </MapContainer>
    </div>
  )
}
