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
import Ondas from '../../components/Ondas'
import { filtrarCentros } from '../../components/filtroCentros'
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

  // Solo centros útiles para el dengue y sin duplicados (el REPS trae odontología, ópticas, estética…).
  const utiles = useMemo(() => filtrarCentros(paquete?.centros ?? []), [paquete])

  const lista = useMemo<ConDistancia[]>(() => {
    const base = utiles.map((c) => ({
      ...c, km: yo && c.lat !== null && c.lon !== null ? haversineKm({ lat: yo[0], lon: yo[1] }, { lat: c.lat, lon: c.lon }) : null,
    }))
    const filtrada = soloUrgencias ? base.filter((c) => c.tiene_urgencias) : base
    return filtrada.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || a.nombre.localeCompare(b.nombre))
  }, [utiles, yo, soloUrgencias])

  // La lista ya va ordenada por distancia: el primero con distancia conocida es el más cercano.
  const cercanoId = lista[0]?.km != null ? lista[0].id : null
  const hayCoords = lista.some((c) => c.lat !== null)
  const nombreMunicipio = municipio ? titulo(municipio.nombre) : ''

  const cercano = lista.find((c) => c.id === cercanoId) ?? null
  const telCercano = cercano ? enlaceLlamar(cercano.telefono) : null
  const resto = cercano ? lista.filter((c) => c.id !== cercano.id) : lista
  const conUrgencias = utiles.filter((c) => c.tiene_urgencias).length

  return (
    <RequiereMunicipio>
      <div className="space-y-6">
        <section className="bloque-marca sube-suave px-6 pb-6 pt-7">
          <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
          <div className="relative">
            <p className="text-aux font-bold text-brote">Red de salud de {nombreMunicipio}</p>
            <h1 className="mt-1 text-display">Centros de salud</h1>
            <p className="mt-2 text-marfil/80">{utiles.length} centros para consultar por dengue, {conUrgencias} con urgencias. La lista funciona sin internet.</p>

            {cercano && (
              <div className="mt-5 rounded-[20px] bg-marfil p-4 text-petroleo">
                <p className="flex items-center gap-2 text-aux font-bold text-turquesa-texto"><Icono nombre="ubicacion" className="h-4 w-4" />El más cercano a ti</p>
                <p className="mt-1 font-display text-h3 leading-tight">{cercano.nombre}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-aux text-petroleo-suave">
                  {textoDistancia(cercano.km)}
                  {cercano.tiene_urgencias && <span className="pildora pildora-error !min-h-[26px] !px-2"><Icono nombre="alerta" className="h-4 w-4" />Urgencias</span>}
                </p>
                <div className={`mt-3 grid gap-2 ${telCercano ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <a href={enlaceComoLlegar(cercano, nombreMunicipio)} target="_blank" rel="noopener noreferrer" className="btn btn-primario !min-h-[48px]"
                    aria-label={`Cómo llegar a ${cercano.nombre} (abre otra página)`}><Icono nombre="ruta" className="h-5 w-5" />Cómo llegar</a>
                  {telCercano && <a href={telCercano} className="btn btn-secundario !min-h-[48px]"><Icono nombre="telefono" className="h-5 w-5" />Llamar</a>}
                </div>
              </div>
            )}
          </div>
        </section>

        <a href="tel:123" className="flex items-center gap-3 rounded-[20px] bg-urgencia-fondo p-4 text-petroleo no-underline">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-urgencia text-blanco"><Icono nombre="telefono" className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1"><span className="block text-label">¿Es una urgencia?</span><span className="block text-aux text-petroleo-suave">Llama al <strong className="text-urgencia">123</strong> antes de salir.</span></span>
        </a>

        {cargandoPaquete && <p role="status" className="text-petroleo-suave">Cargando centros…</p>}
        {errorPaquete && (
          <EstadoVacio titulo="No tenemos los centros de tu municipio" icono="nube">
            <p>{errorPaquete}</p>
          </EstadoVacio>
        )}

        <div role="radiogroup" aria-label="Filtrar centros" className="grid grid-cols-2 gap-1 rounded-pill bg-petroleo/[.06] p-1">
          {[{ v: false, t: 'Todos' }, { v: true, t: 'Con urgencias' }].map((f) => (
            <button key={f.t} type="button" role="radio" aria-checked={soloUrgencias === f.v} onClick={() => { setSoloUrgencias(f.v); setVerTodos(false) }}
              className={`min-h-[44px] rounded-pill text-label transition-all duration-claro ease-claro ${soloUrgencias === f.v ? 'bg-blanco text-petroleo shadow-tarjeta' : 'text-petroleo-suave'}`}>
              {f.t}
            </button>
          ))}
        </div>

        {hayCoords && (enLinea ? (
          <div className="overflow-hidden rounded-[20px] shadow-tarjeta">
            <Suspense fallback={<p role="status" className="p-4 text-petroleo-suave">Cargando mapa…</p>}>
              <MapaCentros centros={lista} yo={yo} cercanoId={cercanoId} />
            </Suspense>
          </div>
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

        {resto.length > 0 && (
          <section aria-labelledby="otros" className="space-y-3">
            <h2 id="otros" className="text-h3">{cercano ? 'Otros centros' : 'Centros'}{yo ? ', del más cercano al más lejano' : ''}</h2>
            <ul aria-label="Centros de salud" className="space-y-3">
              {(verTodos ? resto : resto.slice(0, VISIBLES)).map((c) => {
                const tel = enlaceLlamar(c.telefono)
                return (
                  <li key={c.id} className="tarjeta p-4">
                    <div className="flex items-start gap-3">
                      <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${c.tiene_urgencias ? 'bg-urgencia-fondo text-urgencia' : 'bg-agua text-turquesa-texto'}`}>
                        <Icono nombre="centros" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-label leading-snug">{c.nombre}</h3>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-aux text-petroleo-suave">
                          {c.km != null && <span className="rounded-pill bg-agua px-2 py-0.5 font-bold text-petroleo">{textoDistancia(c.km).replace(/^A /, '')}</span>}
                          {c.tipo && <span>{c.tipo}</span>}
                          {c.tiene_urgencias && <span className="font-bold text-urgencia">Urgencias</span>}
                        </p>
                        {c.direccion && <p className="mt-1 text-aux text-petroleo-suave">{c.direccion}</p>}
                      </div>
                    </div>
                    <div className={`mt-3 grid gap-2 ${tel ? 'grid-cols-2' : 'grid-cols-1'}`}>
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
            {!verTodos && resto.length > VISIBLES && (
              <button type="button" className="btn btn-secundario" onClick={() => setVerTodos(true)}>Ver los {lista.length} centros</button>
            )}
          </section>
        )}

        <p className="text-aux text-petroleo-suave">Fuente: REPS (MinSalud) y OpenStreetMap. "Cómo llegar" necesita internet.</p>
      </div>
    </RequiereMunicipio>
  )
}
