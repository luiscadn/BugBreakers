import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icono } from './Iconos'

export type Valores = Record<string, string | number | null>

interface Base { id: string; titulo: string; ayuda?: string; mostrarSi?: (r: Valores) => boolean }
export interface PreguntaOpciones extends Base {
  tipo: 'opciones'
  opciones: { valor: string; etiqueta: string; detalle?: string }[]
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
  return (
    <section aria-label={nombre} className="flex min-h-[calc(100dvh-15rem)] flex-col">
      <div className="flex items-center justify-between">
        <button type="button" onClick={atras} className="btn-fantasma -ml-3 flex items-center gap-1 rounded-control">
          <Icono nombre="atras" className="h-5 w-5" /> {i === 0 ? 'Salir' : 'Atrás'}
        </button>
        <p className="text-aux font-bold text-petroleo-suave" aria-live="polite">{textoAvance(i, total, preguntas.length)}</p>
      </div>
      <div className="mt-1 flex gap-[3px]" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={i + 1}
        aria-valuetext={textoAvance(i, total, preguntas.length)} aria-label="Avance del cuestionario">
        {visibles.map((p, n) => (
          <span key={p.id} className={`h-1 flex-1 rounded-full transition-colors duration-claro ease-claro ${n <= i ? 'bg-turquesa' : 'bg-petroleo/[.14]'}`} />
        ))}
      </div>

      <div key={q.id} className="pregunta-entra flex flex-1 flex-col" style={{ '--dx': `${dx}px` } as React.CSSProperties}>
        <div className="pt-8">
          {q.tipo === 'opciones' && q.marca === 'alarma' && (
            <p className="mb-3 inline-flex min-h-[32px] items-center gap-2 rounded-pill bg-urgencia-fondo px-3 text-aux font-bold text-petroleo">
              <Icono nombre="alerta" className="h-4 w-4 text-urgencia" /> Signo de alarma
            </p>
          )}
          <h1 ref={titulo} tabIndex={-1} className="outline-none">{q.titulo}</h1>
          {q.ayuda && <p className="mt-2 text-aux text-petroleo-suave">{q.ayuda}</p>}
        </div>

        {q.tipo === 'opciones' && (
          <div className="mt-auto space-y-3 pt-8" role="group" aria-label={q.titulo}>
            {q.opciones.map((o) => {
              const activa = (elegida ?? (resp[q.id] as string | undefined)) === o.valor
              return (
                <button key={o.valor} type="button" aria-pressed={activa} className="opcion"
                  onClick={() => tocar(o.valor, q.corta?.(o.valor) ?? false)}>
                  <span>
                    {o.etiqueta}
                    {o.detalle && <span className="block text-aux text-petroleo-suave">{o.detalle}</span>}
                  </span>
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

const PASO = 'flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-petroleo bg-blanco font-display text-h2 text-petroleo transition-colors duration-claro ease-claro hover:bg-agua disabled:opacity-40'

function Numero({ q, inicial, onOk }: { q: PreguntaNumero; inicial: number; onOk: (v: number | null) => void }) {
  const [v, setV] = useState(inicial)
  const ajustar = (d: number) => setV((x) => Math.min(q.max, Math.max(q.min, x + d)))
  return (
    <div className="mt-auto space-y-4 pt-8">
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
    <div className="mt-auto space-y-4 pt-8">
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
