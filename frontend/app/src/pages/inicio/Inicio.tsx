import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { cargarMunicipios, sinTildes, titulo } from '../../api/municipios'
import { TEXTOS } from '../../components/Avisos'
import Factores from '../../components/Factores'
import { fechaLarga } from '../../components/formato'
import { Icono, type NombreIcono } from '../../components/Iconos'
import { AnillosOscuro, NivelOscuro } from '../../components/NivelVisual'
import Mosquito from '../../components/Mosquito'
import Ondas from '../../components/Ondas'
import LineaDias from '../../components/LineaDias'
import BotonEscuchar, { armarLectura } from '../../components/Voz'
import { chequeoDeHoy, diaDeEnfermedad, fase, mensajeFase } from '../../services'
import { useSeguimiento } from '../../state/seguimiento'
import { infoNivel } from '../../components/riesgo'
import { useEnLinea } from '../../components/useEnLinea'
import type { PrediccionVigente } from '../../services'
import { useApp } from '../../state/AppState'
import { TEXTO_COMPARADO } from '../../logic/riesgoComparado'
import { riesgoDepartamento } from '../../api/riesgoDepartamento'
import type { NivelRiesgo } from '../../api/normalizarRiesgo'

/** Predicción del modelo conectado (el del panel), cuando el municipio la tiene. */
interface PrediccionFuerte { nivel: NivelRiesgo; anio: number | null; semana: number | null }
import type { Municipio } from '../../types'

type EstadoGps = { tipo: 'libre' } | { tipo: 'buscando' } | { tipo: 'sin_permiso' } | { tipo: 'sin_gps' } | { tipo: 'error'; texto: string }

const ACCIONES: { a: string; t: string; d: string; i: NombreIcono; color: string; internet?: boolean }[] = [
  { a: '/sintomas', t: 'Tengo síntomas', d: '¿Consulto o me hago la prueba?', i: 'sintomas', color: 'bg-urgencia-fondo text-urgencia' },
  { a: '/centros', t: 'Centros de salud', d: 'Los más cercanos', i: 'centros', color: 'bg-agua text-turquesa-texto' },
  { a: '/reportar', t: 'Reportar', d: 'Criaderos y casos en tu zona', i: 'reportar', color: 'bg-[#FBE3CF] text-[#7A3E12]' },
  { a: '/mapa', t: 'Mapa', d: 'Cómo está tu departamento', i: 'mapa', color: 'bg-brote/60 text-petroleo', internet: true },
]

/** Agua de la marca (el mismo del banner de Zancu): el riesgo del inicio va en este tono. */
const AGUA = '#D3E8E4'

const PROMESAS: { i: NombreIcono; t: string }[] = [
  { i: 'nube', t: 'Funciona sin internet' },
  { i: 'escudo', t: 'Sin registro ni datos personales' },
  { i: 'datos', t: 'Con datos públicos del INS y la NASA' },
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

  // Con internet, si el municipio tiene predicción del modelo conectado (casos recientes, ROC-AUC 0,91), se usa esa.
  // Sin internet o sin esa predicción, queda la del paquete (modelo base, riesgo comparado).
  const [fuerte, setFuerte] = useState<PrediccionFuerte | null>(null)
  useEffect(() => {
    setFuerte(null)
    if (!municipio || !enLinea) return
    const control = new AbortController()
    riesgoDepartamento(municipio.cod.slice(0, 2), control.signal)
      .then((r) => {
        const m = r.porCod[municipio.cod]
        if (m && r.versionModelo && !r.versionModelo.startsWith('1.')) setFuerte({ nivel: m.nivel, anio: r.anio, semana: r.semana })
      })
      .catch(() => undefined)
    return () => control.abort()
  }, [municipio, enLinea])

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
          <section aria-labelledby="hero" className="bloque-marca sube-suave px-6 pb-16 pt-7">
            <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
            <div className="relative space-y-3">
              <p className="text-aux font-bold text-brote">{cambiando ? 'Tu municipio' : 'Riesgo de dengue, claro y a tiempo'}</p>
              <h1 id="hero" className="text-display">{cambiando ? 'Cambia tu municipio' : 'Entiende el riesgo. Actúa a tiempo.'}</h1>
              {!cambiando && <p className="text-marfil/80">Mira el riesgo de brote donde vives, revisa tus síntomas y sabe qué hacer hoy.</p>}
            </div>
          </section>

          <section aria-label="Elige tu municipio" className="tarjeta relative mx-2 !-mt-12 space-y-4 p-5">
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

          {!cambiando && (
            <ul aria-label="Cómo funciona" className="space-y-3 px-1">
              {PROMESAS.map((p) => (
                <li key={p.t} className="flex items-center gap-3">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-agua text-turquesa-texto"><Icono nombre={p.i} className="h-5 w-5" /></span>
                  <span className="text-label">{p.t}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <TarjetaSeguimiento />

          <section aria-label="Tu municipio" className="bloque-marca sube-suave p-6">
            <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
            <div className="relative">
              <p className="text-aux font-bold text-brote">Tu municipio</p>
              <h1 className="mt-1 text-display">{titulo(municipio.nombre)}</h1>
              <p className="mt-1 flex items-center gap-1 text-marfil/75">
                {titulo(municipio.depto)}
                <button type="button" className="ml-1 min-h-tactil px-2 font-bold text-brote underline-offset-4 hover:underline" onClick={() => setCambiando(true)}>Cambiar</button>
              </p>
              <Vigente prediccion={paquete?.prediccion_vigente ?? null} fuerte={fuerte} cargando={cargandoPaquete} error={errorPaquete} />
            </div>
          </section>

          <nav aria-label="Qué quieres hacer" className="grid grid-cols-2 gap-3">
            {ACCIONES.map((a, n) => (
              <Link key={a.a} to={a.a} className="tarjeta tarjeta-toque sube-suave flex min-h-[148px] flex-col p-4 text-petroleo no-underline"
                style={{ animationDelay: `${120 + n * 60}ms` }}>
                <span aria-hidden="true" className={`flex h-12 w-12 items-center justify-center rounded-2xl ${a.color}`}><Icono nombre={a.i} /></span>
                <span className="mt-auto block pt-3 font-display text-h3 leading-tight">{a.t}</span>
                <span className="mt-1 block text-aux text-petroleo-suave">{a.internet && !enLinea ? 'Necesita internet' : a.d}</span>
              </Link>
            ))}
          </nav>
        </>
      )}

      {!buscando && (
        <Link to="/zancu" aria-label="Pregúntale a Zancu, el mosquito que te enseña a cuidarte. Responde sin internet."
          className="tarjeta-toque relative block overflow-hidden rounded-[24px] bg-agua p-5 pr-[136px] text-petroleo no-underline shadow-tarjeta">
          <Ondas color="#287C79" className="absolute -bottom-28 -right-24 h-72 w-72" />
          <span aria-hidden="true" className="absolute -right-1 bottom-0"><Mosquito estado="quieto" tamano={132} /></span>
          <span aria-hidden="true" className="absolute right-4 top-12 rounded-[14px] rounded-bl-sm bg-blanco px-2.5 py-1 text-[13px] font-bold leading-4 text-petroleo shadow-tarjeta">
            ¡Pregúntame!
          </span>
          <span className="relative block text-aux font-bold text-turquesa-texto">Responde sin internet</span>
          <span className="relative mt-1 block font-display text-h2 leading-tight">Pregúntale a Zancu</span>
          <span className="relative mt-1 block text-aux text-petroleo-suave">El mosquito que te enseña a que no lo dejes vivir cerca.</span>
          <span className="relative mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-pill bg-petroleo px-4 text-label text-marfil">
            Hablar con Zancu <Icono nombre="chevron" className="h-4 w-4" />
          </span>
        </Link>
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
          <p>Sin registro: no pedimos nombre, documento ni dirección. Arca no diagnostica ni reemplaza la consulta médica.</p>
        </div>
        <Link to="/mis-datos" className="btn-fantasma -ml-3 inline-flex items-center gap-2"><Icono nombre="datos" className="h-5 w-5" /> Mis datos guardados</Link>
      </footer>
    </div>
  )
}

/** Riesgo vigente del municipio (paquete offline), por qué y la acción principal, sobre el bloque de marca. */
function Vigente({ prediccion, fuerte, cargando, error }: { prediccion: PrediccionVigente | null; fuerte: PrediccionFuerte | null; cargando: boolean; error: string | null }) {
  const nivel = fuerte ? fuerte.nivel : prediccion ? prediccion.nivel : 'sin_datos'
  return (
    <div aria-live="polite" aria-label="Riesgo vigente" className="mt-6">
      <div className="flex items-center gap-4 rounded-[20px] bg-black/[.14] p-4 ring-1 ring-marfil/[.08]">
        <AnillosOscuro nivel={nivel} animar={!!(prediccion || fuerte)} color={AGUA} />
        <div className="min-w-0 space-y-1">
          {prediccion || fuerte ? (
            <>
              <p className="text-aux text-marfil/70">Próximas 2 a 4 semanas</p>
              <NivelOscuro nivel={nivel} color={AGUA} />
              {fuerte ? (
                <>
                  <p className="text-aux text-marfil/70">Modelo con los casos oficiales, el mismo de la secretaría</p>
                  <p className="text-aux text-marfil/55">Últimos casos publicados: semana {fuerte.semana} de {fuerte.anio}</p>
                </>
              ) : (
                <>
                  <p className="text-aux text-marfil/70">{TEXTO_COMPARADO}</p>
                  {prediccion && <p className="text-aux text-marfil/55">Dato del {fechaLarga(prediccion.emitida_en)}</p>}
                </>
              )}
            </>
          ) : (
            <>
              <p className="font-display text-h3 text-marfil">{cargando ? 'Buscando datos de tu municipio…' : 'Aún sin estimación'}</p>
              {!cargando && <p className="text-aux text-marfil/70">{error ?? 'Cuando haya datos, aquí verás el riesgo de tu municipio.'}</p>}
            </>
          )}
        </div>
      </div>

      {prediccion && prediccion.factores.length > 0 && (
        <div className="mt-5">
          <p className="mb-3 text-label text-marfil">Por qué</p>
          <Factores factores={prediccion.factores} compacto oscuro />
        </div>
      )}

      <Link to="/lugar" className="btn btn-primario mt-6 shadow-[0_10px_24px_-10px_rgba(189,231,141,0.6)]">
        Evaluar mi casa y mi barrio <Icono nombre="chevron" className="h-5 w-5" />
      </Link>
      <p className="mt-3 text-aux text-marfil/60">{TEXTOS.estimacion}</p>
    </div>
  )
}

/** Si hay seguimiento de la fase crítica, es lo primero que se ve al abrir la app. */
function TarjetaSeguimiento() {
  const s = useSeguimiento()
  if (!s) return null
  const dia = diaDeEnfermedad(s)
  const critica = fase(dia) === 'critica'
  const m = mensajeFase(dia)
  const hecho = chequeoDeHoy(s)
  const lectura = armarLectura([m.titulo, hecho ? (hecho.con_signos ? 'Hoy marcaste un signo de alarma. Ve a urgencias.' : 'Hoy ya revisaste: sin signos de alarma.') : '¿Apareció hoy algún signo de alarma? Toca Hacer el chequeo de hoy'])
  return (
    <section aria-labelledby="seg-titulo" className={`sube-suave overflow-hidden rounded-[24px] shadow-tarjeta ${critica ? 'bg-[#FFF1EA] ring-2 ring-[#F08A6C]/50' : 'bg-blanco'}`}>
      <div className="p-5 pb-3">
        <div className="flex items-center gap-3">
          <span className="shrink-0 rounded-full bg-marfil p-1 shadow-tarjeta"><Mosquito estado={critica && !hecho ? 'alerta' : 'feliz'} tamano={44} /></span>
          <p className="min-w-0 flex-1 text-aux font-bold text-riesgo-alto">{critica ? 'Fase crítica del dengue' : 'Seguimiento de tu dengue'}</p>
          <BotonEscuchar texto={lectura} auto className="!min-h-[40px] !px-3 !text-aux" />
        </div>
        <h2 id="seg-titulo" className="mt-3 text-h2 leading-tight">{m.titulo}</h2>
      </div>
      <div className="px-4"><LineaDias hoy={dia} chequeos={s.chequeos} /></div>
      <div className="p-5 pt-3">
        {hecho ? (
          <Link to="/seguimiento" className={`flex items-center justify-between gap-3 rounded-[16px] px-4 py-3 no-underline ${hecho.con_signos ? 'bg-urgencia-fondo text-urgencia' : 'bg-riesgo-bajo-fondo text-riesgo-bajo'}`}>
            <span className="flex items-center gap-2 text-label"><Icono nombre={hecho.con_signos ? 'alerta' : 'check'} className="h-5 w-5" />
              {hecho.con_signos ? 'Marcaste un signo de alarma: ve a urgencias' : 'Hoy ya revisaste: sin signos de alarma'}</span>
            <Icono nombre="chevron" className="h-5 w-5" />
          </Link>
        ) : (
          <>
            <p className="mb-3">¿Apareció hoy algún signo de alarma?</p>
            <Link to="/seguimiento" className="btn btn-primario">Hacer el chequeo de hoy</Link>
          </>
        )}
      </div>
    </section>
  )
}
