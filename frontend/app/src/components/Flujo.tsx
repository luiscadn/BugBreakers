import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icono, type NombreIcono } from './Iconos'

export type Valores = Record<string, string | number | null>

interface Base {
  id: string; titulo: string; ayuda?: string; mostrarSi?: (r: Valores) => boolean
  /** Ícono grande del tema de la pregunta y nombre de la sección ("Tu casa y tu entorno", "El clima"…). */
  icono?: NombreIcono; seccion?: string
}
/** Ícono por defecto de las respuestas sí / no / no sé. */
const ICONO_SNS: Record<string, NombreIcono> = { si: 'si', no: 'no', no_se: 'duda' }
export interface PreguntaOpciones extends Base {
  tipo: 'opciones'
  opciones: { valor: string; etiqueta: string; detalle?: string; icono?: NombreIcono; escala?: number }[]
  /** `cuadricula`: tarjetas grandes en 2 columnas (urbana / rural, escalas de lluvia y calor). */
  disposicion?: 'lista' | 'cuadricula'
  /** Si devuelve true, el flujo termina de inmediato con lo respondido hasta aquí. */
  corta?: (valor: string) => boolean
  /** Marca visible de que es un signo de alarma. */
  marca?: 'alarma'
}
export interface PreguntaNumero extends Base {
  tipo: 'numero'; min: number; max: number; unidad: string; permitirNoSe?: boolean; inicial?: number
}
export interface PreguntaEdad extends Base { tipo: 'edad' }
export type Pregunta = PreguntaOpciones | PreguntaNumero | PreguntaEdad

interface Props {
  preguntas: Pregunta[]
  onTerminar: (r: Valores) => void | Promise<void>
  onCancelar: () => void
  nombre: string
}

const MS = 160
const reduceMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Texto del avance. El total no salta: si faltan preguntas condicionales (p. ej. embarazo) la última visible dice
 *  "Casi terminamos" en vez de un "16 de 16" que luego pasaría a "17 de 17". */
export function textoAvance(indice: number, visibles: number, totalPosible: number): string {
  const ultima = indice >= visibles - 1
  if (ultima && totalPosible > visibles) return 'Casi terminamos'
  if (ultima && visibles > 1) return 'Última pregunta'
  return `${indice + 1} de ${visibles}`
}

export default function Flujo({ preguntas, onTerminar, onCancelar, nombre }: Props) {
  const [resp, setResp] = useState<Valores>({})
  const [i, setI] = useState(0)
  const [elegida, setElegida] = useState<string | null>(null)
  const [dx, setDx] = useState(8)
  const titulo = useRef<HTMLHeadingElement>(null)
  const temporizador = useRef<number | undefined>(undefined)

  const visibles = useMemo(() => preguntas.filter((q) => !q.mostrarSi || q.mostrarSi(resp)), [preguntas, resp])
  const q = visibles[Math.min(i, visibles.length - 1)]

  useEffect(() => { titulo.current?.focus({ preventScroll: true }) }, [q.id])
  useEffect(() => () => window.clearTimeout(temporizador.current), [])

  const avanzar = useCallback((nuevas: Valores, corta = false) => {
    setResp(nuevas)
    const sig = preguntas.filter((p) => !p.mostrarSi || p.mostrarSi(nuevas))
    setElegida(null)
    if (corta || i >= sig.length - 1) { void onTerminar(nuevas) }
    else { setDx(8); setI(i + 1) }
  }, [i, onTerminar, preguntas])

  const responder = (valor: string | number | null, corta = false) => avanzar({ ...resp, [q.id]: valor }, corta)

  /** Opción: se marca al tocar y 160 ms después avanza (sin espera si se prefiere menos movimiento). */
  const tocar = (valor: string, corta: boolean) => {
    if (elegida) return
    setElegida(valor)
    temporizador.current = window.setTimeout(() => responder(valor, corta), reduceMovimiento() ? 0 : MS)
  }

  const atras = () => {
    if (i === 0) { onCancelar(); return }
    window.clearTimeout(temporizador.current)
    setElegida(null); setDx(-8); setI(i - 1)
  }

  const total = visibles.length
  const alarma = q.tipo === 'opciones' && q.marca === 'alarma'
  const icono: NombreIcono = q.icono ?? (alarma ? 'alerta' : 'sintomas')
  return (
    <section aria-label={nombre} className="flex flex-col">
      <div className="flex items-center justify-between">
        <button type="button" onClick={atras} className="btn-fantasma -ml-3 flex items-center gap-1 rounded-control">
          <Icono nombre="atras" className="h-5 w-5" /> {i === 0 ? 'Salir' : 'Atrás'}
        </button>
        <p className="rounded-pill bg-blanco px-3 py-1 text-aux font-bold text-petroleo shadow-tarjeta" aria-live="polite">{textoAvance(i, total, preguntas.length)}</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-petroleo/[.08]" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={i + 1}
        aria-valuetext={textoAvance(i, total, preguntas.length)} aria-label="Avance del cuestionario">
        <span className="block h-full rounded-full bg-gradient-to-r from-turquesa to-brote transition-[width] duration-300 ease-claro"
          style={{ width: `${((i + 1) / total) * 100}%` }} />
      </div>

      <div key={q.id} className="pregunta-entra flex flex-col" style={{ '--dx': `${dx}px` } as React.CSSProperties}>
        <div className={`mt-6 rounded-[24px] p-6 ${alarma ? 'bg-urgencia-fondo' : 'bg-blanco shadow-tarjeta'}`}>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${alarma ? 'bg-urgencia text-blanco' : 'bg-agua text-turquesa-texto'}`}>
              <Icono nombre={icono} className="h-7 w-7" />
            </span>
            {alarma ? (
              <p className="inline-flex items-center gap-2 rounded-pill bg-blanco px-3 py-1 text-aux font-bold text-urgencia">
                <Icono nombre="alerta" className="h-4 w-4" /> Signo de alarma
              </p>
            ) : q.seccion ? <p className="text-aux font-bold text-turquesa-texto">{q.seccion}</p> : null}
          </div>
          <h1 ref={titulo} tabIndex={-1} className="mt-4 outline-none">{q.titulo}</h1>
          {q.ayuda && <p className="mt-2 text-aux text-petroleo-suave">{q.ayuda}</p>}
        </div>

        {q.tipo === 'opciones' && q.disposicion === 'cuadricula' && (
          <div className="mt-5 grid grid-cols-2 gap-3" role="group" aria-label={q.titulo}>
            {q.opciones.map((o) => {
              const activa = (elegida ?? (resp[q.id] as string | undefined)) === o.valor
              return (
                <button key={o.valor} type="button" aria-pressed={activa} onClick={() => tocar(o.valor, q.corta?.(o.valor) ?? false)}
                  className={`flex min-h-[124px] flex-col items-start justify-between rounded-[20px] border-2 p-4 text-left transition-all duration-claro ease-claro active:scale-[0.98] ${activa ? 'border-turquesa bg-agua' : 'border-transparent bg-blanco shadow-tarjeta hover:border-turquesa/40'}`}>
                  {o.escala !== undefined ? <Escala n={o.escala} icono={o.icono ?? 'gota'} activa={activa} /> : (
                    <span aria-hidden="true" className={`flex h-11 w-11 items-center justify-center rounded-xl ${activa ? 'bg-turquesa text-blanco' : 'bg-agua text-turquesa-texto'}`}>
                      <Icono nombre={o.icono ?? 'info'} />
                    </span>
                  )}
                  <span className="mt-3 block">
                    <span className="block text-label">{o.etiqueta}</span>
                    {o.detalle && <span className="block text-aux text-petroleo-suave">{o.detalle}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {q.tipo === 'opciones' && q.disposicion !== 'cuadricula' && (
          <div className="mt-5 space-y-3" role="group" aria-label={q.titulo}>
            {q.opciones.map((o) => {
              const activa = (elegida ?? (resp[q.id] as string | undefined)) === o.valor
              const ic = o.icono ?? ICONO_SNS[o.valor]
              return (
                <button key={o.valor} type="button" aria-pressed={activa} onClick={() => tocar(o.valor, q.corta?.(o.valor) ?? false)}
                  className={`flex min-h-[64px] w-full items-center gap-4 rounded-[18px] border-2 px-4 py-3 text-left text-body transition-all duration-claro ease-claro active:scale-[0.99] ${activa ? 'border-turquesa bg-agua' : 'border-transparent bg-blanco shadow-tarjeta hover:border-turquesa/40'}`}>
                  {ic && (
                    <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${activa ? 'bg-turquesa text-blanco' : 'bg-marfil text-petroleo'}`}>
                      <Icono nombre={ic} className="h-6 w-6" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{o.etiqueta}</span>
                    {o.detalle && <span className="block text-aux text-petroleo-suave">{o.detalle}</span>}
                  </span>
                  <span aria-hidden="true" className={`h-6 w-6 shrink-0 rounded-full border-2 ${activa ? 'border-turquesa bg-turquesa shadow-[inset_0_0_0_4px_#D3E8E4]' : 'border-petroleo/25'}`} />
                </button>
              )
            })}
          </div>
        )}

        {q.tipo === 'numero' && (
          <Numero key={q.id} q={q} inicial={(resp[q.id] as number | null | undefined) ?? q.inicial ?? q.min} onOk={(v) => responder(v)} />
        )}
        {q.tipo === 'edad' && (
          <Edad key={q.id} inicial={typeof resp[q.id] === 'number' ? (resp[q.id] as number) : undefined} onOk={(v) => responder(v)} />
        )}
      </div>
    </section>
  )
}

/** Escala visual: n íconos llenos de 3 (0 = ninguno), para lluvia y calor. */
function Escala({ n, icono, activa }: { n: number; icono: NombreIcono; activa: boolean }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {[0, 1, 2].map((k) => (
        <span key={k} className={`flex h-9 w-9 items-center justify-center rounded-lg ${k < n ? (activa ? 'bg-turquesa text-blanco' : 'bg-agua text-turquesa-texto') : 'bg-petroleo/[.05] text-petroleo/25'}`}>
          <Icono nombre={icono} className="h-5 w-5" />
        </span>
      ))}
    </span>
  )
}

const PASO = 'flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-petroleo bg-blanco font-display text-h2 text-petroleo transition-colors duration-claro ease-claro hover:bg-agua disabled:opacity-40'

function Numero({ q, inicial, onOk }: { q: PreguntaNumero; inicial: number; onOk: (v: number | null) => void }) {
  const [v, setV] = useState(inicial)
  const ajustar = (d: number) => setV((x) => Math.min(q.max, Math.max(q.min, x + d)))
  return (
    <div className="mt-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => ajustar(-1)} disabled={v <= q.min} aria-label="Restar uno" className={PASO}><Icono nombre="menos" /></button>
        <div className="min-w-0 flex-1">
          <input type="number" inputMode="numeric" min={q.min} max={q.max} value={v} aria-label={q.unidad} name={q.id} autoComplete="off"
            onChange={(e) => setV(Math.min(q.max, Math.max(q.min, Math.round(Number(e.target.value)) || 0)))}
            className="campo text-center font-display text-display" />
          <p className="mt-1 text-center text-aux text-petroleo-suave">{q.unidad}</p>
        </div>
        <button type="button" onClick={() => ajustar(1)} disabled={v >= q.max} aria-label="Sumar uno" className={PASO}><Icono nombre="mas" /></button>
      </div>
      <button type="button" className="btn btn-primario" onClick={() => onOk(v)}>Continuar</button>
      {q.permitirNoSe && <button type="button" className="btn btn-secundario" onClick={() => onOk(null)}>No sé</button>}
    </div>
  )
}

function Edad({ inicial, onOk }: { inicial?: number; onOk: (v: number | null) => void }) {
  const enMeses = inicial !== undefined && inicial < 1
  const [unidad, setUnidad] = useState<'anios' | 'meses'>(enMeses ? 'meses' : 'anios')
  const [txt, setTxt] = useState(inicial === undefined ? '' : String(enMeses ? Math.round(inicial * 12) : Math.round(inicial)))
  const n = Number(txt)
  const max = unidad === 'anios' ? 110 : 23
  const valido = txt !== '' && Number.isFinite(n) && n >= 0 && n <= max
  const error = txt !== '' && !valido
  return (
    <div className="mt-5 space-y-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Unidad de edad">
        {(['anios', 'meses'] as const).map((u) => (
          <button key={u} type="button" aria-pressed={unidad === u} onClick={() => setUnidad(u)}
            className={`min-h-tactil rounded-control border-2 px-2 py-2 text-label transition-colors duration-claro ease-claro ${unidad === u ? 'border-turquesa bg-agua' : 'border-petroleo/[.14] bg-blanco'}`}>
            {u === 'anios' ? 'Años' : 'Meses (menor de 2 años)'}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="mb-1 block text-label">Edad en {unidad === 'anios' ? 'años' : 'meses'}</span>
        <input type="number" inputMode="numeric" min={0} max={max} value={txt} placeholder="0" name="edad" autoComplete="off" aria-invalid={error}
          aria-describedby={error ? 'edad-error' : undefined} onChange={(e) => setTxt(e.target.value)}
          className="campo text-center font-display text-display" />
      </label>
      {error && <p id="edad-error" role="alert" className="flex items-center gap-2 text-aux font-bold text-urgencia"><Icono nombre="alerta" className="h-4 w-4" />Escribe una edad entre 0 y {max}.</p>}
      <button type="button" className="btn btn-primario" disabled={!valido} onClick={() => onOk(unidad === 'anios' ? n : n / 12)}>Continuar</button>
      <button type="button" className="btn btn-secundario" onClick={() => onOk(null)}>No sé</button>
    </div>
  )
}
