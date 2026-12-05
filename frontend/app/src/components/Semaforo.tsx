import type { NivelRiesgo as NivelLugar } from '../services'

const ESTILO: Record<NivelLugar, { clase: string; etiqueta: string; forma: string }> = {
  bajo: { clase: 'border-emerald-700 bg-emerald-50 text-emerald-950', etiqueta: 'Riesgo bajo', forma: '●' },
  medio: { clase: 'border-amber-600 bg-amber-50 text-amber-950', etiqueta: 'Riesgo medio', forma: '▲' },
  alto: { clase: 'border-red-700 bg-red-50 text-red-950', etiqueta: 'Riesgo alto', forma: '■' },
}

export const etiquetaNivel = (n: NivelLugar) => ESTILO[n].etiqueta

/** Semáforo: el color nunca va solo; siempre lleva forma y texto escrito. */
export default function Semaforo({ nivel }: { nivel: NivelLugar }) {
  const e = ESTILO[nivel]
  const orden: NivelLugar[] = ['bajo', 'medio', 'alto']
  return (
    <div role="status" className={`rounded-2xl border-2 p-4 ${e.clase}`}>
      <p className="flex items-center gap-3 text-2xl font-extrabold">
        <span aria-hidden="true" className="text-3xl leading-none">{e.forma}</span>
        {e.etiqueta}
      </p>
      <ol className="mt-3 grid grid-cols-3 gap-1.5 text-center text-xs font-semibold" aria-label="Escala de riesgo">
        {orden.map((n) => (
          <li key={n}
            className={`rounded-md px-1 py-1.5 ${n === nivel ? 'bg-slate-900 text-white' : 'bg-white/70 text-slate-600'}`}
            aria-current={n === nivel ? 'true' : undefined}>
            {n === 'bajo' ? 'Bajo' : n === 'medio' ? 'Medio' : 'Alto'}
          </li>
        ))}
      </ol>
    </div>
  )
}
