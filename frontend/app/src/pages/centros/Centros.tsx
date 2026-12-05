import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { titulo } from '../../api/municipios'
import { haversineKm, type Centro } from '../../services'
import { Aviso } from '../../components/Avisos'
import { enlaceComoLlegar, enlaceLlamar, textoDistancia } from '../../components/enlaces'
import EstadoVacio from '../../components/EstadoVacio'
import { Icono } from '../../components/Iconos'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { useEnLinea } from '../../components/useEnLinea'
import { useApp } from '../../state/AppState'

const MapaCentros = lazy(() => import('./MapaCentros'))

type ConDistancia = Centro & { km: number | null }

/** Cuántos centros se ven de entrada; el resto, con "Ver los N centros". */
const VISIBLES = 8

export default function Centros() {
  const { municipio, celda, paquete, cargandoPaquete, errorPaquete } = useApp()
  const enLinea = useEnLinea()
  const [soloUrgencias, setSoloUrgencias] = useState(false)
  const [verTodos, setVerTodos] = useState(false)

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

  // La lista ya va ordenada por distancia: el primero con distancia conocida es el más cercano.
  const cercanoId = lista[0]?.km != null ? lista[0].id : null
  const hayCoords = lista.some((c) => c.lat !== null)
  const nombreMunicipio = municipio ? titulo(municipio.nombre) : ''

  return (
    <RequiereMunicipio>
      <div className="space-y-6">
        <h1>Centros de salud{nombreMunicipio ? ` en ${nombreMunicipio}` : ''}</h1>

        {cargandoPaquete && <p role="status" className="text-petroleo-suave">Cargando centros…</p>}
        {errorPaquete && (
          <EstadoVacio titulo="No tenemos los centros de tu municipio" icono="nube">
            <p>{errorPaquete}</p>
          </EstadoVacio>
        )}

        <div className="border-y border-petroleo/10 py-1">
          <button type="button" role="switch" aria-checked={soloUrgencias} onClick={() => setSoloUrgencias((v) => !v)} className="interruptor">
            <span>Solo con urgencias</span>
            <span className="interruptor-pista" aria-hidden="true" />
          </button>
        </div>

        {hayCoords && (enLinea ? (
          <Suspense fallback={<p role="status" className="text-petroleo-suave">Cargando mapa…</p>}>
            <MapaCentros centros={lista} yo={yo} cercanoId={cercanoId} />
          </Suspense>
        ) : (
          <Aviso tipo="alerta">
            <p className="font-bold">El mapa necesita conexión</p>
            <p>Cuando vuelva el internet aparece aquí. La lista de abajo funciona sin conexión.</p>
          </Aviso>
        ))}

        {!yo && lista.length > 0 && (
          <Aviso>
            <p>Sin tu ubicación aproximada no podemos ordenar los centros por cercanía; van en orden alfabético.</p>
            <Link to="/" className="btn-fantasma -ml-3 mt-1 inline-flex items-center rounded-control">Elegir mi ubicación en Inicio</Link>
          </Aviso>
        )}

        {!cargandoPaquete && lista.length === 0 && !errorPaquete && (
          soloUrgencias ? (
            <EstadoVacio titulo="Ningún centro registra urgencias" icono="centros"
              accion={<button type="button" className="btn btn-secundario" onClick={() => setSoloUrgencias(false)}>Ver todos los centros</button>}>
              <p>No hay centros con urgencias en los datos de tu municipio. Si es una urgencia, llama al 123.</p>
            </EstadoVacio>
          ) : (
            <EstadoVacio titulo="Aún no hay centros registrados aquí" icono="centros"
              accion={<a href="tel:123" className="btn btn-urgente"><Icono nombre="telefono" className="h-5 w-5" />Llamar al 123</a>}>
              <p>No tenemos centros de salud para este municipio. Si es una urgencia, llama al 123.</p>
            </EstadoVacio>
          )
        )}

        {lista.length > 0 && (
          <>
          <p className="text-aux text-petroleo-suave">
            {lista.length} {lista.length === 1 ? 'centro' : 'centros'}{yo ? ', del más cercano al más lejano' : ''}.
          </p>
          <ul aria-label="Centros de salud">
            {(verTodos ? lista : lista.slice(0, VISIBLES)).map((c) => {
              const tel = enlaceLlamar(c.telefono)
              return (
                <li key={c.id} className="fila-lista">
                  {c.id === cercanoId && (
                    <p className="mb-1 inline-flex items-center gap-1 rounded-pill bg-agua px-3 text-aux font-bold text-petroleo">
                      <Icono nombre="ubicacion" className="h-4 w-4 text-turquesa-texto" />El más cercano
                    </p>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-label">{c.nombre}</h2>
                    {c.tiene_urgencias && (
                      <span className="pildora pildora-error shrink-0"><Icono nombre="alerta" className="h-4 w-4" />Urgencias</span>
                    )}
                  </div>
                  <p className="mt-1 text-aux text-petroleo-suave">{textoDistancia(c.km)}</p>
                  {c.tipo && <p className="text-aux text-petroleo-suave">{c.tipo}</p>}
                  {c.direccion && <p className="text-aux text-petroleo-suave">{c.direccion}</p>}
                  <div className={`mt-3 grid gap-3 ${tel ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {tel && <a href={tel} className="btn-compacto" aria-label={`Llamar a ${c.nombre}`}><Icono nombre="telefono" className="h-5 w-5" />Llamar</a>}
                    <a href={enlaceComoLlegar(c, nombreMunicipio)} target="_blank" rel="noopener noreferrer"
                      className="btn-compacto" aria-label={`Cómo llegar a ${c.nombre} (abre otra página)`}>
                      <Icono nombre="ruta" className="h-5 w-5" />Cómo llegar
                    </a>
                  </div>
                </li>
              )
            })}
          </ul>
          {!verTodos && lista.length > VISIBLES && (
            <button type="button" className="btn btn-secundario" onClick={() => setVerTodos(true)}>Ver los {lista.length} centros</button>
          )}
          </>
        )}

        <p className="text-aux text-petroleo-suave">
          Ante una urgencia llama al <a href="tel:123" className="font-bold text-turquesa-texto underline underline-offset-4">123</a>. Cómo llegar necesita internet.
        </p>
      </div>
    </RequiereMunicipio>
  )
}
