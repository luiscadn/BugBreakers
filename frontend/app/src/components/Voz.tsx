import { useEffect, useState, useSyncExternalStore } from 'react'
import { Icono } from './Iconos'

/**
 * Lectura en voz alta con la voz del teléfono (Web Speech API, speechSynthesis). No usa internet si el
 * teléfono tiene la voz en español instalada (la mayoría de Android la trae). Para personas mayores o que
 * casi no leen: con el "modo voz" encendido, cada pregunta nueva se lee sola.
 */
const CLAVE_MODO = 'arca:voz'

export function soportaVoz(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

type VozInfo = Pick<SpeechSynthesisVoice, 'lang' | 'localService'> & { name?: string }

/** Palabras que usan los navegadores para sus voces neuronales (suenan como una persona). */
const NATURAL = /natural|neural|online|premium|enhanced|mejorad|siri|google/i

/**
 * Elige la voz más natural en español. Puntaje: Colombia > Latinoamérica > España; voz neuronal o "natural"
 * (Edge trae "Salomé" y "Gonzalo" de Colombia) por encima de la básica. Sin internet solo sirven las instaladas.
 */
export function elegirVoz(voces: VozInfo[], enLinea = true): number {
  const region = (lang: string) => {
    const l = lang.toLowerCase().replace('_', '-')
    if (l.startsWith('es-co')) return 40
    if (/^es-(419|us|mx|ve|pe|ec|cl|ar|pa|cr|gt|hn|ni|sv|do|pr|bo|py|uy|cu)/.test(l)) return 25
    if (l.startsWith('es')) return 10
    return -1
  }
  let mejor = -1
  let puntaje = -Infinity
  voces.forEach((v, i) => {
    const r = region(v.lang)
    if (r < 0) return
    if (!enLinea && !v.localService) return
    const p = r + (NATURAL.test(v.name ?? '') ? 30 : 0) + (v.localService ? 5 : 0)
    if (p > puntaje) { puntaje = p; mejor = i }
  })
  return mejor
}

/** Une textos en frases que se leen bien: cada parte termina en punto. */
export function armarLectura(partes: (string | null | undefined | false)[]): string {
  return partes
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .map((p) => p.trim().replace(/[.:;,]?$/, (m) => (m === '?' ? m : '.')))
    .join(' ')
    .replace(/\?\./g, '?')
}

// ---- estado compartido: qué se está leyendo y si el modo voz está encendido ----
let leyendo: string | null = null
let modo = false
try { modo = typeof localStorage !== 'undefined' && localStorage.getItem(CLAVE_MODO) === '1' } catch { /* modo privado */ }
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f) } }

// ---- audio grabado por una persona (public/voz/<clave>.mp3, listado en public/voz/indice.json) ----
let grabadas: Promise<Set<string>> | null = null
let audio: HTMLAudioElement | null = null
function claves(): Promise<Set<string>> {
  if (!grabadas) {
    grabadas = fetch('/voz/indice.json').then((r) => (r.ok ? r.json() : [])).then((l: string[]) => new Set(l)).catch(() => new Set<string>())
  }
  return grabadas
}

export function callar(): void {
  if (audio) { audio.pause(); audio = null }
  if (soportaVoz()) window.speechSynthesis.cancel()
  leyendo = null
  avisar()
}

/** Lee el texto. Si hay una grabación para `clave`, suena la grabación (voz humana, sin internet). */
export function hablar(texto: string, clave?: string): void {
  if (!texto) return
  callar()
  leyendo = texto
  avisar()
  if (clave) {
    void claves().then((c) => {
      if (leyendo !== texto) return
      if (!c.has(clave)) { sintetizar(texto); return }
      const a = new Audio(`/voz/${clave}.mp3`)
      audio = a
      a.onended = () => { if (leyendo === texto) { leyendo = null; audio = null; avisar() } }
      a.onerror = () => { audio = null; sintetizar(texto) }
      a.play().catch(() => { audio = null; sintetizar(texto) })
    })
    return
  }
  sintetizar(texto)
}

function sintetizar(texto: string): void {
  if (!soportaVoz()) { leyendo = null; avisar(); return }
  const s = window.speechSynthesis
  s.cancel()
  const u = new SpeechSynthesisUtterance(texto)
  const voces = s.getVoices()
  const i = elegirVoz(voces, typeof navigator === 'undefined' || navigator.onLine !== false)
  if (i >= 0) u.voice = voces[i]
  u.lang = i >= 0 ? voces[i].lang : 'es-CO'
  // Un poco más lento que lo normal y con pausas: se entiende mejor y suena menos robótico.
  u.rate = 0.9
  u.pitch = 1.02
  u.onend = () => { if (leyendo === texto) { leyendo = null; avisar() } }
  u.onerror = u.onend
  s.speak(u)
}

export function ponerModoVoz(activo: boolean): void {
  modo = activo
  try { localStorage.setItem(CLAVE_MODO, activo ? '1' : '0') } catch { /* modo privado */ }
  if (!activo) callar()
  avisar()
}

export function useVoz() {
  const estado = useSyncExternalStore(suscribir, () => `${modo ? 1 : 0}|${leyendo ?? ''}`, () => '0|')
  const [m, l] = [estado.startsWith('1'), estado.slice(2)]
  return { modoVoz: m, leyendo: l || null }
}

/**
 * Botón "Escuchar". `auto`: si el modo voz está encendido, lee el texto apenas aparece (preguntas, resultados).
 * Tocarlo enciende el modo voz; "Detener" lo apaga.
 */
export default function BotonEscuchar({ texto, clave, auto = false, oscuro = false, className = '' }: {
  texto: string; clave?: string; auto?: boolean; oscuro?: boolean; className?: string
}) {
  const { modoVoz, leyendo } = useVoz()
  const [listo, setListo] = useState(false)
  useEffect(() => { setListo(soportaVoz()) }, [])

  // Las voces cargan tarde en Chrome: al llegar, si toca leer solo, se lee.
  useEffect(() => {
    if (!listo || !auto || !modoVoz) return
    const t = window.setTimeout(() => hablar(texto, clave), 250)
    return () => window.clearTimeout(t)
  }, [listo, auto, modoVoz, texto, clave])

  // Al salir de la pantalla, se calla lo que estaba leyendo de ella.
  useEffect(() => () => { if (leyendo === texto) callar() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!listo) return null
  const activo = leyendo === texto
  const base = oscuro
    ? activo ? 'bg-brote text-petroleo' : 'bg-marfil/10 text-marfil ring-1 ring-marfil/20'
    : activo ? 'bg-turquesa text-blanco' : 'bg-agua text-petroleo'
  return (
    <button type="button" aria-pressed={activo}
      onClick={() => { if (activo) { ponerModoVoz(false) } else { ponerModoVoz(true); hablar(texto, clave) } }}
      className={`inline-flex min-h-tactil shrink-0 items-center gap-2 rounded-pill px-4 text-label transition-colors duration-claro ease-claro ${base} ${className}`}>
      <Icono nombre={activo ? 'detener' : 'bocina'} className="h-5 w-5" />
      {activo ? 'Detener' : 'Escuchar'}
      {activo && <span aria-hidden="true" className="flex items-end gap-[2px]">{[0, 1, 2].map((k) => <span key={k} className="onda-voz block w-[3px] rounded-full bg-current" style={{ animationDelay: `${k * 120}ms` }} />)}</span>}
    </button>
  )
}
