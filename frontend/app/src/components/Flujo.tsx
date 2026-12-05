import { useEffect, useMemo, useRef, useState } from 'react'
import { Icono } from './Iconos'

export type Valores = Record<string, string | number | null>

interface Base { id: string; titulo: string; ayuda?: string; mostrarSi?: (r: Valores) => boolean }
export interface PreguntaOpciones extends Base {
  tipo: 'opciones'
  opciones: { valor: string; etiqueta: string; detalle?: string }[]
  /** Si devuelve true, el flujo termina de inmediato con lo respondido hasta aquí. */
  corta?: (valor: string) => boolean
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

const OPCION = 'min-h-[56px] w-full rounded-xl border-2 px-4 py-3 text-left text-lg font-semibold transition'

export default function Flujo({ preguntas, onTerminar, onCancelar, nombre }: Props) {
  const [resp, setResp] = useState<Valores>({})
  const [i, setI] = useState(0)
  const titulo = useRef<HTMLHeadingElement>(null)

  const visibles = useMemo(() => preguntas.filter((q) => !q.mostrarSi || q.mostrarSi(resp)), [preguntas, resp])
  const q = visibles[Math.min(i, visibles.length - 1)]

  useEffect(() => { titulo.current?.focus() }, [i])

  const avanzar = (nuevas: Valores, corta = false) => {
    setResp(nuevas)
    const sig = preguntas.filter((p) => !p.mostrarSi || p.mostrarSi(nuevas))
    if (corta || i >= sig.length - 1) onTerminar(nuevas)
    else setI(i + 1)
  }
  const responder = (valor: string | number | null, corta = false) => avanzar({ ...resp, [q.id]: valor }, corta)

  return (
    <section aria-label={nombre} className="space-y-5">
      <div>
        <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
          <button type="button" onClick={() => (i === 0 ? onCancelar() : setI(i - 1))}
            className="min-h-tactil -ml-2 flex items-center gap-1 rounded-lg px-2 text-marca-700">
            <Icono nombre="atras" className="h-5 w-5" /> {i === 0 ? 'Salir' : 'Atrás'}
          </button>
          <span>Pregunta {i + 1} de {visibles.length}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar"
          aria-valuemin={1} aria-valuemax={visibles.length} aria-valuenow={i + 1} aria-label="Avance del cuestionario">
          <div className="h-full rounded-full bg-marca-600 transition-all" style={{ width: `${((i + 1) / visibles.length) * 100}%` }} />
        </div>
      </div>

      <div>
        <h2 ref={titulo} tabIndex={-1} className="text-2xl font-bold leading-snug outline-none">{q.titulo}</h2>
        {q.ayuda && <p className="mt-1 text-slate-600">{q.ayuda}</p>}
      </div>

      {q.tipo === 'opciones' && (
        <div className="space-y-3" role="group" aria-label={q.titulo}>
          {q.opciones.map((o) => {
            const activa = resp[q.id] === o.valor
            return (
              <button key={o.valor} type="button" aria-pressed={activa}
                onClick={() => responder(o.valor, q.corta?.(o.valor) ?? false)}
                className={`${OPCION} ${activa ? 'border-marca-600 bg-marca-50 text-marca-800' : 'border-slate-300 bg-white hover:border-marca-600'}`}>
                {activa && <span aria-hidden="true">✓ </span>}{o.etiqueta}
                {o.detalle && <span className="block text-base font-normal text-slate-600">{o.detalle}</span>}
              </button>
            )
          })}
        </div>
      )}

      {q.tipo === 'numero' && (
        <Numero key={q.id} q={q} inicial={(resp[q.id] as number | null | undefined) ?? q.inicial ?? q.min}
          onOk={(v) => responder(v)} />
      )}
      {q.tipo === 'edad' && <Edad key={q.id} inicial={typeof resp[q.id] === 'number' ? (resp[q.id] as number) : undefined} onOk={(v) => responder(v)} />}
    </section>
  )
}

function Numero({ q, inicial, onOk }: { q: PreguntaNumero; inicial: number; onOk: (v: number | null) => void }) {
  const [v, setV] = useState(inicial)
  const ajustar = (d: number) => setV((x) => Math.min(q.max, Math.max(q.min, x + d)))
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-4">
        <button type="button" onClick={() => ajustar(-1)} aria-label="Restar uno" className="h-14 w-14 rounded-full border-2 border-slate-300 bg-white text-3xl font-bold">−</button>
        <div className="min-w-[7rem] text-center">
          <input type="number" inputMode="numeric" min={q.min} max={q.max} value={v}
            aria-label={q.unidad}
            onChange={(e) => setV(Math.min(q.max, Math.max(q.min, Number(e.target.value) || 0)))}
            className="w-24 rounded-lg border-2 border-slate-300 py-2 text-center text-4xl font-extrabold" />
          <p className="mt-1 text-sm text-slate-600">{q.unidad}</p>
        </div>
        <button type="button" onClick={() => ajustar(1)} aria-label="Sumar uno" className="h-14 w-14 rounded-full border-2 border-slate-300 bg-white text-3xl font-bold">+</button>
      </div>
      <button type="button" className="btn btn-primario" onClick={() => onOk(v)}>Continuar</button>
      {q.permitirNoSe && <button type="button" className="btn btn-suave" onClick={() => onOk(null)}>No sé</button>}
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
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Unidad de edad">
        {(['anios', 'meses'] as const).map((u) => (
          <button key={u} type="button" aria-pressed={unidad === u} onClick={() => setUnidad(u)}
            className={`min-h-tactil rounded-xl border-2 py-2 font-semibold ${unidad === u ? 'border-marca-600 bg-marca-50 text-marca-800' : 'border-slate-300 bg-white'}`}>
            {u === 'anios' ? 'Años' : 'Meses (menores de 2 años)'}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="sr-only">Edad en {unidad === 'anios' ? 'años' : 'meses'}</span>
        <input type="number" inputMode="numeric" min={0} max={max} value={txt} placeholder="0"
          onChange={(e) => setTxt(e.target.value)}
          className="w-full rounded-xl border-2 border-slate-300 py-3 text-center text-4xl font-extrabold" />
      </label>
      {!valido && txt !== '' && <p role="alert" className="text-sm text-red-800">Escribe una edad entre 0 y {max}.</p>}
      <button type="button" className="btn btn-primario" disabled={!valido} onClick={() => onOk(unidad === 'anios' ? n : n / 12)}>Continuar</button>
      <button type="button" className="btn btn-suave" onClick={() => onOk(null)}>No sé</button>
    </div>
  )
}
