import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { cargarMunicipios, sinTildes, titulo } from '../../api/municipios'
import { TEXTOS } from '../../components/Avisos'
import Factores from '../../components/Factores'
import { fechaLarga } from '../../components/formato'
import { Icono, type NombreIcono } from '../../components/Iconos'
import RiskRings from '../../components/RiskRings'
import { infoNivel } from '../../components/riesgo'
import { useEnLinea } from '../../components/useEnLinea'
import type { PrediccionVigente } from '../../services'
import { useApp } from '../../state/AppState'
import type { Municipio } from '../../types'

type EstadoGps = { tipo: 'libre' } | { tipo: 'buscando' } | { tipo: 'sin_permiso' } | { tipo: 'sin_gps' } | { tipo: 'error'; texto: string }

const ACCIONES: { a: string; t: string; d: string; i: NombreIcono; internet?: boolean }[] = [
  { a: '/sintomas', t: 'Tengo síntomas', d: 'Te decimos si conviene consultar o hacerte la prueba', i: 'sintomas' },
  { a: '/centros', t: 'Centros de salud', d: 'Los más cercanos, con teléfono', i: 'centros' },
  { a: '/reportar', t: 'Reportar en mi zona', d: 'Casos, criaderos o fumigación pendiente', i: 'reportar' },
  { a: '/mapa', t: 'Mapa del departamento', d: 'Cómo está cada municipio', i: 'mapa', internet: true },
]

/** Ordena: nombre exacto, palabra completa, empieza igual, contiene y, al final, coincide el departamento. */
function buscar(lista: Municipio[], q: string): Municipio[] {
  const t = sinTildes(q)
  if (t.length < 2) return []
  const puntaje = (m: Municipio) => {
    const n = sinTildes(m.nombre)
    const palabras = n.split(/[\s,.-]+/)
    if (n === t) return 0
    if (palabras.includes(t)) return 0.5 // "cali" → "Santiago de Cali"
    if (n.startsWith(t)) return 1
    if (palabras.some((w) => w.startsWith(t))) return 1.5
    if (n.includes(t)) return 2
    return sinTildes(m.depto).includes(t) ? 3 : 9
  }
  return lista.map((m) => ({ m, p: puntaje(m) })).filter((x) => x.p < 9)
    .sort((a, b) => a.p - b.p || a.m.nombre.length - b.m.nombre.length).slice(0, 8).map((x) => x.m)
}

const TEXTO_GPS: Record<'sin_permiso' | 'sin_gps', string> = {
  sin_permiso: 'Bloqueaste el permiso de ubicación. Actívalo en los ajustes del navegador o busca tu municipio por nombre.',
  sin_gps: 'Este teléfono o navegador no tiene ubicación disponible. Busca tu municipio por nombre.',
}

export default function Inicio() {
  const { municipio, paquete, cargandoPaquete, errorPaquete, elegirMunicipio, usarMiUbicacion, olvidarMunicipio } = useApp()
  const enLinea = useEnLinea()
  const [lista, setLista] = useState<Municipio[]>([])
  const [q, setQ] = useState('')
  const [gps, setGps] = useState<EstadoGps>({ tipo: 'libre' })
  const [errorLista, setErrorLista] = useState<string | null>(null)
  const [cambiando, setCambiando] = useState(false)

  useEffect(() => { cargarMunicipios().then(setLista).catch(() => setErrorLista('No pudimos cargar la lista de municipios. Abre la app una vez con internet.')) }, [])
  const resultados = useMemo(() => buscar(lista, q), [q, lista])

  const usarGps = async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setGps({ tipo: 'sin_gps' }); return }
    setGps({ tipo: 'buscando' })
    try { await usarMiUbicacion(); setCambiando(false); setGps({ tipo: 'libre' }) }
    catch (e) {
      const permiso = await navigator.permissions?.query({ name: 'geolocation' }).then((p) => p.state).catch(() => null)
      setGps(permiso === 'denied' ? { tipo: 'sin_permiso' }
        : { tipo: 'error', texto: e instanceof Error ? e.message : 'No pudimos usar tu ubicación. Busca tu municipio por nombre.' })
    }
  }

  const buscando = !municipio || cambiando
  return (
    <div className="space-y-8">
      {buscando ? (
        <>
          <section aria-labelledby="hero" className="space-y-3 pt-4">
            <h1 id="hero" className="text-display">{cambiando ? 'Cambia tu municipio' : 'Entiende el riesgo. Actúa a tiempo.'}</h1>
            {!cambiando && <p>Mira el riesgo de dengue donde vives y sabe qué hacer. Funciona sin internet.</p>}
          </section>

          <section aria-label="Elige tu municipio" className="space-y-4">
            <div>
              <label htmlFor="buscar-municipio" className="mb-1 block text-label">Busca tu municipio</label>
              <div className="relative">
                <Icono nombre="buscar" className="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-petroleo" />
                <input id="buscar-municipio" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej. Cali, Tuluá, Bucaramanga…" name="municipio" spellCheck={false}
                  autoComplete="off" enterKeyHint="search" className="campo pl-12" aria-describedby="estado-busqueda" />
              </div>
              <p id="estado-busqueda" role="status" className="mt-1 text-aux text-petroleo-suave">
                {q.trim().length >= 2 && resultados.length === 0 && lista.length > 0 ? 'No encontramos ese municipio. Revisa cómo lo escribiste.'
                  : resultados.length > 0 ? `${resultados.length} ${resultados.length === 1 ? 'municipio encontrado' : 'municipios encontrados'}` : 'Escribe al menos 2 letras.'}
              </p>
            </div>
            {resultados.length > 0 && (
              <ul className="border-t border-petroleo/10">
                {resultados.map((m) => (
                  <li key={m.cod} className="border-b border-petroleo/10">
                    <button type="button" className="flex min-h-[56px] w-full flex-col items-start justify-center px-1 py-2 text-left transition-colors duration-claro ease-claro hover:bg-agua/40"
                      onClick={() => { elegirMunicipio(m); setQ(''); setCambiando(false) }}>
                      <span className="text-label">{titulo(m.nombre)}</span>
                      <span className="text-aux text-petroleo-suave">{titulo(m.depto)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {errorLista && <p role="alert" className="flex gap-2 text-aux font-bold text-urgencia"><Icono nombre="alerta" className="h-4 w-4 shrink-0" />{errorLista}</p>}

            <div className="space-y-2 pt-2">
              <button type="button" className="btn btn-secundario" onClick={usarGps} disabled={gps.tipo === 'buscando'}>
                <Icono nombre="ubicacion" />{gps.tipo === 'buscando' ? 'Buscando tu ubicación…' : 'Usar mi ubicación'}
              </button>
              <p role="status" className="text-aux text-petroleo-suave">
                {gps.tipo === 'buscando' ? 'Puede tardar unos segundos. Tu ubicación exacta no sale del teléfono.'
                  : gps.tipo === 'sin_permiso' || gps.tipo === 'sin_gps' ? TEXTO_GPS[gps.tipo]
                  : gps.tipo === 'error' ? gps.texto
                  : 'Solo usamos tu ubicación para encontrar tu municipio.'}
              </p>
            </div>
            {municipio && (
              <div className="flex gap-2">
                <button type="button" className="btn-fantasma" onClick={() => setCambiando(false)}>Cancelar</button>
                <button type="button" className="btn-fantasma" onClick={() => { olvidarMunicipio(); setCambiando(false) }}>Quitar mi municipio</button>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          <section aria-label="Tu municipio" className="space-y-1 pt-2">
            <h1 className="text-display">{titulo(municipio.nombre)}</h1>
            <p className="flex items-center gap-1 text-petroleo-suave">
              {titulo(municipio.depto)}
              <button type="button" className="btn-fantasma ml-1" onClick={() => setCambiando(true)}>Cambiar</button>
            </p>
          </section>

          <Vigente prediccion={paquete?.prediccion_vigente ?? null} cargando={cargandoPaquete} error={errorPaquete} />

          <nav aria-label="Qué quieres hacer">
            {ACCIONES.map((a) => (
              <Link key={a.a} to={a.a} className="fila-accion">
                <Icono nombre={a.i} />
                <span className="min-w-0 flex-1">
                  <span className="block text-label">{a.t}</span>
                  <span className="block text-aux text-petroleo-suave">{a.internet && !enLinea ? 'Necesita internet' : a.d}</span>
                </span>
                <Icono nombre="chevron" className="h-5 w-5 shrink-0 text-petroleo-suave" />
              </Link>
            ))}
          </nav>
        </>
      )}

      <footer className="space-y-4 border-t border-petroleo/10 pt-6">
        <a href="tel:123" className="flex items-center gap-3 rounded-contenedor bg-urgencia-fondo p-4 text-petroleo no-underline">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-urgencia text-blanco">
            <Icono nombre="telefono" className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-label">¿Es una emergencia?</span>
            <span className="block text-aux text-petroleo-suave">Llama al <strong className="text-urgencia">123</strong>. Funciona aunque no tengas datos.</span>
          </span>
        </a>
        <div className="flex items-start gap-3 text-aux text-petroleo-suave">
          <Icono nombre="escudo" className="mt-0.5 h-5 w-5 shrink-0 text-turquesa-texto" />
          <p>Sin registro: no pedimos nombre, documento ni dirección. Dengue en Claro no diagnostica ni reemplaza la consulta médica.</p>
        </div>
        <Link to="/mis-datos" className="btn-fantasma -ml-3 inline-flex items-center gap-2"><Icono nombre="datos" className="h-5 w-5" /> Mis datos guardados</Link>
      </footer>
    </div>
  )
}

/** Bloque protagonista: riesgo vigente del municipio (paquete offline), por qué y la acción principal. */
function Vigente({ prediccion, cargando, error }: { prediccion: PrediccionVigente | null; cargando: boolean; error: string | null }) {
  const info = infoNivel(prediccion ? prediccion.nivel : 'sin_datos')
  return (
    <section aria-live="polite" aria-label="Riesgo vigente" className={`rounded-contenedor p-5 ${info.claseFondo}`}>
      <div className="flex items-center gap-4">
        <RiskRings nivel={prediccion ? prediccion.nivel : 'sin_datos'} tamano="md" animar={!!prediccion} />
        <div className="min-w-0">
          {prediccion ? (
            <>
              <p className="text-aux font-bold text-petroleo">Próximas 2 a 4 semanas</p>
              <p className={`font-display text-h1 ${info.claseTexto}`}><span aria-hidden="true" className="mr-2 text-h2">{info.simbolo}</span>{info.etiqueta}</p>
              <p className="text-aux text-petroleo-suave">Dato del {fechaLarga(prediccion.emitida_en)}</p>
            </>
          ) : (
            <>
              <p className="font-display text-h3 text-sin-datos">{cargando ? 'Buscando datos de tu municipio…' : 'Aún sin estimación para esta semana'}</p>
              {!cargando && <p className="text-aux text-petroleo-suave">{error ?? 'Cuando haya datos, aquí verás el riesgo de tu municipio.'}</p>}
            </>
          )}
        </div>
      </div>

      {prediccion && prediccion.factores.length > 0 && (
        <div className="mt-5 border-t border-petroleo/10 pt-4">
          <p className="mb-3 text-label">Por qué</p>
          <Factores factores={prediccion.factores} compacto />
        </div>
      )}

      <Link to="/lugar" className="btn btn-primario mt-5">Evaluar mi casa y mi barrio</Link>
      <p className="mt-3 text-aux text-petroleo-suave">{TEXTOS.estimacion} Tus respuestas lo ajustan a tu casa.</p>
    </section>
  )
}
