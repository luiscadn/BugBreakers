import type { Chequeo } from '../services'
import { FASE_CRITICA } from '../services'

/**
 * Línea de días 1 a 8 de la enfermedad: pasado, hoy y la fase crítica (3 a 7) resaltada.
 * Cada día revisado sin signos lleva un ✓; con signos, un "!". Decorativa con resumen para lectores de pantalla.
 */
export default function LineaDias({ hoy, chequeos = [], oscuro = false }: { hoy: number; chequeos?: Chequeo[]; oscuro?: boolean }) {
  const dias = Array.from({ length: 8 }, (_, i) => i + 1)
  const ok = new Set(chequeos.filter((c) => !c.con_signos).map((c) => c.dia))
  const alerta = new Set(chequeos.filter((c) => c.con_signos).map((c) => c.dia))
  const base = oscuro ? 'text-marfil' : 'text-petroleo'
  return (
    <div className={base}>
      <p className="sr-only">Hoy es el día {hoy} de 14. La fase de más cuidado va del día {FASE_CRITICA.desde} al {FASE_CRITICA.hasta}.</p>
      <div aria-hidden="true" className="relative">
        {/* franja de la fase crítica */}
        <div className="absolute inset-y-0 rounded-[14px]"
          style={{
            left: `${((FASE_CRITICA.desde - 1) / dias.length) * 100}%`,
            width: `${((FASE_CRITICA.hasta - FASE_CRITICA.desde + 1) / dias.length) * 100}%`,
            background: oscuro ? 'rgba(240,138,108,0.16)' : '#FCE4D8',
          }} />
        <ol className="relative grid grid-cols-8 py-2">
          {dias.map((d) => {
            const esHoy = d === hoy || (hoy > 8 && d === 8)
            const pasado = d < hoy
            const circulo = esHoy
              ? (oscuro ? 'bg-brote text-petroleo ring-4 ring-brote/30' : 'bg-petroleo text-marfil ring-4 ring-petroleo/15')
              : pasado
                ? (oscuro ? 'bg-marfil/25 text-marfil' : 'bg-petroleo/15 text-petroleo')
                : (oscuro ? 'border-2 border-marfil/30 text-marfil/70' : 'border-2 border-petroleo/20 text-petroleo-suave')
            return (
              <li key={d} className="flex flex-col items-center gap-1">
                <span className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-[14px] font-extrabold ${circulo}`}>
                  {alerta.has(d) ? '!' : ok.has(d) && !esHoy ? '✓' : d}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
      <div aria-hidden="true" className="mt-1 grid grid-cols-8 text-center text-[12px] font-bold leading-4">
        <span className="col-span-2 opacity-70">Fiebre</span>
        <span className="col-span-5" style={{ color: oscuro ? '#F08A6C' : '#9B381E' }}>Fase crítica</span>
        <span className="opacity-70">Mejora</span>
      </div>
    </div>
  )
}
