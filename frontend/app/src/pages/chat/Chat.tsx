import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { titulo } from '../../api/municipios'
import { INICIALES, type Accion } from '../../chat/conocimiento'
import { responder, type EstadoZancu, type Respuesta } from '../../chat/motor'
import { Icono } from '../../components/Iconos'
import Mosquito from '../../components/Mosquito'
import Ondas from '../../components/Ondas'
import BotonEscuchar, { armarLectura, hablar, useVoz } from '../../components/Voz'
import { useApp } from '../../state/AppState'
import { diaDeEnfermedad } from '../../services'
import { useSeguimiento } from '../../state/seguimiento'
import { useRonda } from '../../state/ronda'
import { progresoRonda, rondaVencida } from '../../services'

type Mensaje =
  | { id: number; de: 'persona'; texto: string }
  | { id: number; de: 'zancu'; r: Respuesta }

const CLAVE = 'arca:chat'

function cargar(): Mensaje[] {
  try { return JSON.parse(sessionStorage.getItem(CLAVE) ?? '[]') as Mensaje[] } catch { return [] }
}

type Reconocedor = { lang: string; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }
function crearReconocedor(): Reconocedor | null {
  const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor }
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!C) return null
  const r = new C()
  r.lang = 'es-CO'
  r.interimResults = false
  return r
}

export default function Chat() {
  const { municipio, paquete } = useApp()
  const { modoVoz } = useVoz()
  const seg = useSeguimiento()
  const diaSeg = seg ? diaDeEnfermedad(seg) : null
  const ronda = useRonda()
  const [mensajes, setMensajes] = useState<Mensaje[]>(cargar)
  const [texto, setTexto] = useState('')
  const [escribiendo, setEscribiendo] = useState(false)
  const [escuchando, setEscuchando] = useState(false)
  const [puedeDictar, setPuedeDictar] = useState(false)
  const fin = useRef<HTMLDivElement>(null)
  const rec = useRef<Reconocedor | null>(null)

  useEffect(() => { setPuedeDictar(!!crearReconocedor()) }, [])
  useEffect(() => { sessionStorage.setItem(CLAVE, JSON.stringify(mensajes.slice(-40))) }, [mensajes])
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [mensajes, escribiendo])

  const ultima = [...mensajes].reverse().find((m): m is Extract<Mensaje, { de: 'zancu' }> => m.de === 'zancu')
  const estado: EstadoZancu = escribiendo ? 'habla' : ultima?.r.estado ?? 'quieto'
  const sugerencias = ultima?.r.sugerencias ?? INICIALES
  const pred = paquete?.prediccion_vigente ?? null

  const enviar = (t: string) => {
    const limpio = t.trim()
    if (!limpio || escribiendo) return
    setTexto('')
    setMensajes((m) => [...m, { id: Date.now(), de: 'persona', texto: limpio }])
    setEscribiendo(true)
    const r = responder(limpio, {
      municipio: municipio ? titulo(municipio.nombre) : null,
      prediccion: pred ? { nivel: pred.nivel, factores: pred.factores } : null,
      diaSeguimiento: diaSeg,
      ronda: ronda ? { ...progresoRonda(ronda), vencida: rondaVencida(ronda) } : null,
    })
    // Una pausa corta, proporcional a la respuesta: se siente como una conversación.
    const espera = r.urgente ? 300 : Math.min(1400, 450 + r.textos.join(' ').length * 4)
    window.setTimeout(() => {
      setMensajes((m) => [...m, { id: Date.now() + 1, de: 'zancu', r }])
      setEscribiendo(false)
      if (modoVoz || r.urgente) hablar(armarLectura(r.textos))
    }, espera)
  }

  const dictar = () => {
    if (escuchando) { rec.current?.stop(); return }
    const r = crearReconocedor()
    if (!r) return
    rec.current = r
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript ?? ''; if (t) enviar(t) }
    r.onend = () => setEscuchando(false)
    r.onerror = () => setEscuchando(false)
    setEscuchando(true)
    r.start()
  }

  return (
    <div className="flex min-h-[calc(100dvh-15rem)] flex-col">
      {/* Presentación de Zancu */}
      <section className={`bloque-marca sube-suave flex items-center gap-4 px-5 ${mensajes.length === 0 ? 'py-7' : 'py-4'}`}>
        <Ondas className="absolute -right-24 -top-24 h-72 w-72" />
        <div className={`relative shrink-0 rounded-full bg-marfil shadow-[0_0_0_6px_rgba(248,245,235,0.14)] ${mensajes.length === 0 ? 'p-2' : 'p-1'}`}>
          <Mosquito estado={estado} tamano={mensajes.length === 0 ? 104 : 64} />
        </div>
        <div className="relative min-w-0">
          <p className="text-aux font-bold text-brote">Tu guía contra el dengue</p>
          <h1 className={mensajes.length === 0 ? 'text-h1' : 'text-h2'}>Zancu</h1>
          {mensajes.length === 0 && (
            <p className="mt-1 text-aux text-marfil/80">Soy el mosquito que transmite el dengue. Pregúntame lo que quieras y te enseño a que no me dejes vivir cerca.</p>
          )}
          {mensajes.length > 0 && (
            <p className="text-aux text-marfil/70" aria-live="polite">{escribiendo ? 'Escribiendo…' : 'Sin internet, en tu teléfono'}</p>
          )}
        </div>
      </section>

      {/* Conversación */}
      <div className="flex-1 space-y-4 py-5" aria-live="polite">
        {mensajes.length === 0 && (
          <div className="globo-entra flex items-end gap-2">
            <span className="mb-1 shrink-0"><Mosquito estado="feliz" tamano={34} /></span>
            <div className="max-w-[85%] rounded-[20px] rounded-bl-md bg-blanco p-4 shadow-tarjeta">
              <p>{diaSeg ? `¡Hola! Hoy es tu día ${diaSeg} de síntomas. ¿Cómo sigues? ` : '¡Hola! '}¿Qué quieres saber? Puedes escribir, dictar o tocar una pregunta de abajo.</p>
            </div>
          </div>
        )}
        {mensajes.map((m) => m.de === 'persona' ? (
          <div key={m.id} className="globo-entra flex justify-end">
            <p className="max-w-[80%] rounded-[20px] rounded-br-md bg-petroleo px-4 py-3 text-marfil">{m.texto}</p>
          </div>
        ) : (
          <MensajeZancu key={m.id} r={m.r} />
        ))}
        {escribiendo && (
          <div className="flex items-end gap-2">
            <span className="mb-1 shrink-0"><Mosquito estado="habla" tamano={34} /></span>
            <div className="flex gap-1.5 rounded-[20px] rounded-bl-md bg-blanco px-4 py-4 shadow-tarjeta" aria-label="Zancu está escribiendo">
              {[0, 1, 2].map((k) => <span key={k} className="escribe h-2 w-2 rounded-full bg-petroleo" style={{ animationDelay: `${k * 150}ms` }} />)}
            </div>
          </div>
        )}
        <div ref={fin} />
      </div>

      {/* Respuestas rápidas y caja de texto */}
      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] -mx-5 border-t border-petroleo/[.06] bg-marfil/95 px-5 pb-3 pt-3 backdrop-blur-md">
        <div className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="Preguntas sugeridas">
          {sugerencias.map((s) => (
            <button key={s} type="button" onClick={() => enviar(s)} disabled={escribiendo}
              className="shrink-0 rounded-pill border-2 border-turquesa/40 bg-blanco px-3 py-2 text-aux font-bold text-petroleo transition-colors duration-claro ease-claro hover:border-turquesa disabled:opacity-50">
              {s}
            </button>
          ))}
        </div>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); enviar(texto) }}>
          <label htmlFor="pregunta" className="sr-only">Escribe tu pregunta</label>
          <input id="pregunta" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={escuchando ? 'Te escucho…' : 'Escribe tu pregunta…'}
            autoComplete="off" enterKeyHint="send" maxLength={200}
            className="min-h-[52px] min-w-0 flex-1 rounded-pill border-2 border-petroleo/[.14] bg-blanco px-5 text-body text-petroleo placeholder:text-petroleo-suave focus:border-turquesa focus:outline-none" />
          {puedeDictar && (
            <button type="button" onClick={dictar} aria-pressed={escuchando} aria-label={escuchando ? 'Dejar de escuchar' : 'Dictar la pregunta'}
              className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full transition-colors duration-claro ease-claro ${escuchando ? 'bg-urgencia text-blanco' : 'bg-agua text-petroleo'}`}>
              <Icono nombre="microfono" className="h-6 w-6" />
            </button>
          )}
          <button type="submit" disabled={!texto.trim() || escribiendo} aria-label="Enviar pregunta"
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-brote text-petroleo transition-opacity duration-claro disabled:opacity-40">
            <Icono nombre="enviar" className="h-6 w-6" />
          </button>
        </form>
        <p className="mt-2 text-center text-[13px] leading-4 text-petroleo-suave">Zancu orienta, no diagnostica. En una emergencia llama al 123.</p>
      </div>
    </div>
  )
}

function MensajeZancu({ r }: { r: Respuesta }) {
  return (
    <div className="globo-entra flex items-end gap-2">
      <span className="mb-1 shrink-0"><Mosquito estado={r.urgente ? 'alerta' : 'quieto'} tamano={34} /></span>
      <div className={`max-w-[85%] space-y-3 rounded-[20px] rounded-bl-md p-4 ${r.urgente ? 'border-l-[6px] border-urgencia bg-urgencia-fondo' : 'bg-blanco shadow-tarjeta'}`}>
        {r.textos.map((t, i) => (
          <p key={i} className={`whitespace-pre-line ${r.urgente && i === 1 ? 'font-display text-h3 text-urgencia' : ''}`}>{t}</p>
        ))}
        {r.acciones.length > 0 && (
          <div className="flex flex-col gap-2 pt-1">
            {r.acciones.map((a) => <BotonAccion key={a.a} a={a} />)}
          </div>
        )}
        <BotonEscuchar texto={armarLectura(r.textos)} className="!min-h-[40px] !px-3 !text-aux" />
      </div>
    </div>
  )
}

function BotonAccion({ a }: { a: Accion }) {
  if (a.tipo === 'llamar') {
    return <a href={a.a} className="btn btn-urgente !min-h-[48px]"><Icono nombre="telefono" className="h-5 w-5" />{a.texto}</a>
  }
  return (
    <Link to={a.a} className="btn btn-secundario !min-h-[48px] justify-between">
      {a.texto}<Icono nombre="chevron" className="h-5 w-5" />
    </Link>
  )
}
