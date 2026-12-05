/** Mensajes obligatorios, copiados TAL CUAL de reglas_ops.json de Isabella (clave `mensajes`).
 *  Su prueba src/tests/logic/textos.test.ts exige que este archivo traiga el texto literal, y
 *  src/tests/app/avisos.test.ts comprueba que sigan idénticos a mensajes(). No cambiar la redacción sin avisarle. */
export const TEXTOS = {
  inicioSintomas:
    'Esta herramienta no diagnostica dengue. Según tus respuestas te diremos si es recomendable que te hagas la prueba en un centro de salud.',
  noDiagnostico:
    'Esto no es un diagnóstico. Solo una prueba de laboratorio hecha por personal de salud confirma el dengue.',
  noIbuprofeno:
    'No tomes ibuprofeno, naproxeno ni aspirina. Para la fiebre, solo acetaminofén y mucho suero oral.',
  urgencias: 'Ve a urgencias ahora. Si no puedes llegar, llama al 123.',
  estimacion: 'Es una estimación con datos públicos, no una declaración oficial de brote.',
  menor: 'Si el cuestionario es sobre un niño o niña, debe responderlo un adulto.',
  consentimiento:
    'Acepto compartir mis respuestas de forma anónima para que las entidades de salud vean cuántos casos sospechosos hay en mi zona.',
}

/** Clave de TEXTOS → clave de mensajes() en la lógica. */
export const CLAVE_MENSAJE = {
  inicioSintomas: 'inicio_sintomas',
  noDiagnostico: 'no_diagnostico',
  noIbuprofeno: 'no_aines',
  urgencias: 'urgencias',
  estimacion: 'riesgo_no_oficial',
  menor: 'menor_de_edad',
  consentimiento: 'consentimiento',
} as const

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
