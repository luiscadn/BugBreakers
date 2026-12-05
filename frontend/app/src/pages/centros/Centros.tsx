import { lazy, Suspense, useMemo, useState } from 'react'
import { titulo } from '../../api/municipios'
import { haversineKm, type Centro } from '../../services'
import { Aviso } from '../../components/Avisos'
import { enlaceComoLlegar, enlaceLlamar, textoDistancia } from '../../components/enlaces'
import { Icono } from '../../components/Iconos'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { useEnLinea } from '../../components/useEnLinea'
import { useApp } from '../../state/AppState'

const MapaCentros = lazy(() => import('./MapaCentros'))

type ConDistancia = Centro & { km: number | null }


export default function Centros() {
  const { municipio, celda, paquete, cargandoPaquete, errorPaquete } = useApp()
  const enLinea = useEnLinea()
  const [soloUrgencias, setSoloUrgencias] = useState(false)

  const yo = useMemo<[number, number] | null>(() => {
    if (!celda) return null
    const [la, lo] = celda.split(',').map(Number)
    return Number.isFinite(la) && Number.isFinite(lo) ? [la, lo] : null
  }, [celda])

  const lista = useMemo<ConDistancia[]>(() => {
    const base = (paquete?.centros ?? []).map((c) => ({
      ...c, km: yo && c.lat !== null && c.lon !== null ? haversineKm({ lat: yo[0], lon: yo[1] }, { lat: c.lat, lon: c.lon }) : null,
    }))
    const filtrada = soloUrgencias ? base.filter((c) => c.tiene_urgencias) : base
    return filtrada.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || a.nombre.localeCompare(b.nombre))
  }, [paquete, yo, soloUrgencias])

  const hayCoords = lista.some((c) => c.lat !== null)

  return (
    <RequiereMunicipio>
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold">Centros de salud{municipio ? ` en ${titulo(municipio.nombre)}` : ''}</h1>

        {cargandoPaquete && <p role="status">Cargando centros…</p>}
        {errorPaquete && <Aviso tipo="error">{errorPaquete}</Aviso>}

        <button type="button" aria-pressed={soloUrgencias} onClick={() => setSoloUrgencias((v) => !v)}
          className={`min-h-tactil rounded-full border-2 px-4 py-2 font-semibold ${soloUrgencias ? 'border-marca-600 bg-marca-50 text-marca-800' : 'border-slate-300 bg-white'}`}>
          {soloUrgencias ? '✓ ' : ''}Solo con urgencias
        </button>

        {hayCoords && (enLinea ? (
          <Suspense fallback={<p role="status">Cargando mapa…</p>}><MapaCentros centros={lista} yo={yo} /></Suspense>
        ) : (
          <Aviso tipo="alerta">Sin internet no se puede mostrar el mapa. La lista de abajo sí funciona.</Aviso>
        ))}

        {!yo && lista.length > 0 && (
          <Aviso>No tenemos tu ubicación aproximada, así que la lista no está ordenada por distancia. Puedes dar permiso de ubicación desde Inicio → Cambiar → Usar mi ubicación.</Aviso>
        )}

        {!cargandoPaquete && lista.length === 0 && !errorPaquete && (
          <Aviso>{soloUrgencias ? 'No hay centros con urgencias registrados. Quita el filtro para ver todos.' : 'Aún no tenemos centros de salud registrados para este municipio. Si es una urgencia, llama al 123.'}</Aviso>
        )}

        <ul className="space-y-3">
          {lista.map((c) => (
            <li key={c.id} className="tarjeta space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-bold leading-snug">{c.nombre}</h2>
                {c.tiene_urgencias && <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-900">Urgencias</span>}
              </div>
              {c.direccion && <p className="text-slate-700">{c.direccion}</p>}
              <p className="text-sm text-slate-600">
                {textoDistancia(c.km)}
                {c.tipo ? ` · ${c.tipo}` : ''}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {enlaceLlamar(c.telefono)
                  ? <a href={enlaceLlamar(c.telefono) ?? undefined} className="btn btn-secundario" aria-label={`Llamar a ${c.nombre}`}><Icono nombre="telefono" className="h-5 w-5" />Llamar</a>
                  : <span className="btn btn-suave pointer-events-none">Sin teléfono</span>}
                <a href={enlaceComoLlegar(c, municipio ? titulo(municipio.nombre) : '')} target="_blank" rel="noopener noreferrer"
                  className="btn btn-primario" aria-label={`Cómo llegar a ${c.nombre} (abre otra página)`}>Cómo llegar</a>
              </div>
            </li>
          ))}
        </ul>

        <p className="text-sm text-slate-600">Ante una urgencia llama al <a href="tel:123" className="font-bold underline">123</a>. Cómo llegar requiere internet.</p>
      </div>
    </RequiereMunicipio>
  )
}
