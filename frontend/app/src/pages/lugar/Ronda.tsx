import { Link } from 'react-router-dom'
import { Icono, type NombreIcono } from '../../components/Iconos'
import Mosquito from '../../components/Mosquito'
import Ondas from '../../components/Ondas'
import BotonEscuchar, { armarLectura } from '../../components/Voz'
import { progresoRonda, proximaRonda, rachaRonda, rondaVencida } from '../../services'
import { borrarRonda, empezarNuevaSemana, marcarEnRonda, useRonda } from '../../state/ronda'

const ICONO: Record<string, NombreIcono> = {
  tanque_lavar_tapar: 'gota', tapar_recipientes_agua: 'recipiente', vaciar_recipientes_agua: 'recipiente', llantas: 'llanta',
  recipientes_voltear: 'recipiente', basura: 'basura', vegetacion: 'hoja', floreros: 'gota', revision_semanal: 'buscar',
  reportar_criaderos: 'reportar',
}

export const fechaCorta = (f: string) =>
  new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })

/** Anillo de progreso (decorativo: el número va escrito al lado). */
export function AnilloProgreso({ porcentaje, tamano = 132, oscuro = false }: { porcentaje: number; tamano?: number; oscuro?: boolean }) {
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 120 120" width={tamano} height={tamano} aria-hidden="true" className="-rotate-90 shrink-0">
      <circle cx="60" cy="60" r={r} fill="none" stroke={oscuro ? 'rgba(248,245,235,0.14)' : '#103E4314'} strokeWidth="12" />
      <circle cx="60" cy="60" r={r} fill="none" stroke="#BDE78D" strokeWidth="12" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - porcentaje / 100)} style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(.2,.8,.2,1)' }} />
    </svg>
  )
}

export default function RondaPantalla() {
  const r = useRonda()

  if (!r) {
    return (
      <div className="space-y-6">
        <section className="tarjeta flex flex-col items-center p-6 text-center">
          <Mosquito estado="quieto" tamano={96} />
          <h1 className="mt-3 text-h2">Aún no tienes tu ronda</h1>
          <p className="mt-2 text-petroleo-suave">Evalúa tu casa y tu barrio: con tus respuestas armo una lista de 10 minutos para hacer cada semana.</p>
          <Link to="/lugar" className="btn btn-primario mt-5">Evaluar mi casa y mi barrio</Link>
        </section>
      </div>
    )
  }

  const p = progresoRonda(r)
  const completa = p.total > 0 && p.hechas === p.total
  const semanas = rachaRonda(r)
  const toca = rondaVencida(r)
  const pendientes = r.acciones.filter((a) => !a.hecha)
  const lectura = armarLectura([
    toca ? 'Toca la ronda de esta semana' : `Tu ronda de esta semana: llevas ${p.hechas} de ${p.total} acciones`,
    pendientes.length > 0 && `Te falta: ${pendientes.map((a) => a.texto.toLowerCase()).join('; ')}`,
    completa && '¡Completaste la ronda! Sin agua quieta, el mosquito no tiene dónde nacer',
  ])

  return (
    <div className="space-y-6">
      <section className="bloque-marca sube-suave px-6 pb-6 pt-6">
        <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-h1">Tu ronda</h1>
            <BotonEscuchar texto={lectura} auto oscuro />
          </div>
          <div className="mt-4 flex items-center gap-5">
            <div className="relative">
              <AnilloProgreso porcentaje={p.porcentaje} tamano={112} oscuro />
              <span className="absolute inset-0 flex items-center justify-center font-display text-[28px] font-extrabold">{p.porcentaje}%</span>
            </div>
            <div className="space-y-1">
              <p className="font-display text-h2">{p.hechas} de {p.total} listas</p>
              <p className="text-aux text-marfil/70 first-letter:uppercase">{toca ? 'Toca la de esta semana' : `Próxima: ${fechaCorta(proximaRonda(r))}`}</p>
              {semanas > 0 && <p className="text-aux font-bold text-brote">{semanas} {semanas === 1 ? 'semana' : 'semanas'} seguidas</p>}
            </div>
          </div>
        </div>
      </section>

      {toca && (
        <section className="tarjeta flex items-center gap-4 border-2 border-brote p-4">
          <Mosquito estado="alerta" tamano={56} />
          <div className="min-w-0 flex-1">
            <p className="text-label">¡Toca la ronda de esta semana!</p>
            <p className="text-aux text-petroleo-suave">La semana pasada hiciste {p.hechas} de {p.total}.</p>
          </div>
          <button type="button" className="btn btn-primario !w-auto !min-h-[44px] px-4" onClick={empezarNuevaSemana}>Empezar</button>
        </section>
      )}

      {completa && !toca && (
        <section className="sube-suave flex items-center gap-4 rounded-[24px] bg-brote p-5">
          <Mosquito estado="feliz" tamano={72} />
          <div>
            <p className="font-display text-h3">¡Ronda completa!</p>
            <p className="text-aux">Me dejaste sin dónde poner mis huevos. Nos vemos el {fechaCorta(proximaRonda(r))}.</p>
          </div>
        </section>
      )}

      <section aria-labelledby="lista" className="space-y-3">
        <div>
          <h2 id="lista" className="text-h3">Esta semana</h2>
          <p className="text-aux text-petroleo-suave">Toca cada una cuando la hagas. Una vez por semana: así el mosquito no alcanza a nacer.</p>
        </div>
        <ul className="space-y-3">
          {r.acciones.map((a) => (
            <li key={a.id}>
              <button type="button" role="checkbox" aria-checked={a.hecha} disabled={toca} onClick={() => marcarEnRonda(a.id, !a.hecha)}
                className={`flex w-full items-center gap-4 rounded-[20px] border-2 p-4 text-left transition-all duration-claro ease-claro active:scale-[0.99] disabled:opacity-60 ${a.hecha ? 'border-transparent bg-riesgo-bajo-fondo' : 'border-transparent bg-blanco shadow-tarjeta'}`}>
                <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${a.hecha ? 'bg-blanco/70 text-riesgo-bajo' : 'bg-agua text-turquesa-texto'}`}>
                  <Icono nombre={ICONO[a.id] ?? 'check'} />
                </span>
                <span className={`min-w-0 flex-1 ${a.hecha ? 'text-petroleo-suave line-through decoration-2' : 'font-bold'}`}>{a.texto}</span>
                <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${a.hecha ? 'border-riesgo-bajo bg-riesgo-bajo text-blanco' : 'border-petroleo/25'}`}>
                  {a.hecha && <Icono nombre="check" className="h-5 w-5" />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {r.historial.length > 0 && (
        <section aria-labelledby="semanas" className="tarjeta p-5">
          <h2 id="semanas" className="text-h3">Semanas anteriores</h2>
          <ol className="mt-4 flex items-end gap-2">
            {r.historial.slice(-8).map((s) => {
              const pct = s.total ? Math.round((s.hechas / s.total) * 100) : 0
              return (
                <li key={s.inicio} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[12px] font-bold">{pct}%</span>
                  <span className="flex h-20 w-full items-end overflow-hidden rounded-lg bg-petroleo/[.06]">
                    <span className={`w-full rounded-lg ${pct >= 80 ? 'bg-brote' : 'bg-[#F4D35E]'}`} style={{ height: `${Math.max(6, pct)}%` }} />
                  </span>
                  <span className="text-[12px] text-petroleo-suave">{new Date(`${s.inicio}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</span>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      <section className="space-y-3">
        <Link to="/reportar" className="btn btn-secundario"><Icono nombre="reportar" className="h-5 w-5" />Vi un criadero afuera: reportar</Link>
        <button type="button" className="btn-fantasma -ml-3 text-aux" onClick={borrarRonda}>Quitar mi ronda</button>
        <p className="flex items-start gap-3 text-aux text-petroleo-suave"><Icono nombre="escudo" className="h-5 w-5 shrink-0" />Tu ronda se guarda solo en tu teléfono.</p>
      </section>
    </div>
  )
}
