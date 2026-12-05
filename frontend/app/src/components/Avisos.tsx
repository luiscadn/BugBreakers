import { mensajes } from '../services'

const M = mensajes()

/** Mensajes obligatorios: salen de la lógica de Isabella (reglas_ops.json), no se copian aquí. */
export const TEXTOS = {
  inicioSintomas: M.inicio_sintomas,
  noDiagnostico: M.no_diagnostico,
  noIbuprofeno: M.no_aines,
  urgencias: M.urgencias,
  estimacion: M.riesgo_no_oficial,
  menor: M.menor_de_edad,
  consentimiento: M.consentimiento,
}

export function AvisosResultado({ incluir, extra = [] }: { incluir: ('noDiagnostico' | 'noIbuprofeno' | 'estimacion')[]; extra?: string[] }) {
  const textos = [...extra, ...incluir.map((k) => TEXTOS[k])].filter((t, i, l) => l.indexOf(t) === i)
  return (
    <aside className="space-y-2 rounded-2xl border border-slate-300 bg-slate-100 p-4 text-sm text-slate-800" aria-label="Avisos importantes">
      {textos.map((t) => <p key={t}>{t}</p>)}
    </aside>
  )
}

export function Aviso({ tipo = 'info', children }: { tipo?: 'info' | 'alerta' | 'error'; children: React.ReactNode }) {
  const c = tipo === 'error' ? 'border-red-600 bg-red-50 text-red-950'
    : tipo === 'alerta' ? 'border-amber-600 bg-amber-50 text-amber-950'
    : 'border-marca-600 bg-marca-50 text-slate-900'
  return <div role={tipo === 'info' ? 'note' : 'alert'} className={`rounded-xl border-l-4 p-3 text-sm ${c}`}>{children}</div>
}
