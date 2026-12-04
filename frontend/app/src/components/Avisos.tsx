/** Mensajes obligatorios (documento de solución, "Privacidad, anonimato y mensajes de no diagnóstico").
 *  Isabella revisa todos los textos; no cambiar la redacción sin avisarle. */
export const TEXTOS = {
  inicioSintomas:
    'Esta herramienta no diagnostica dengue. Según tus respuestas te diremos si es recomendable que te hagas la prueba en un centro de salud.',
  noDiagnostico:
    'Esto no es un diagnóstico. Solo una prueba de laboratorio hecha por personal de salud confirma el dengue.',
  noIbuprofeno:
    'No tomes ibuprofeno, naproxeno ni aspirina. Para la fiebre, solo acetaminofén y mucho suero oral.',
  urgencias: 'Ve a urgencias ahora. Si no puedes llegar, llama al 123.',
  estimacion: 'Es una estimación con datos públicos, no una declaración oficial de brote.',
  menor: 'Si las respuestas son sobre un niño o una niña, las debe responder un adulto.',
  consentimiento:
    'Acepto compartir mis respuestas de forma anónima para que las entidades de salud vean cuántos casos sospechosos hay en mi zona.',
}

export function AvisosResultado({ incluir }: { incluir: ('noDiagnostico' | 'noIbuprofeno' | 'estimacion')[] }) {
  return (
    <aside className="space-y-2 rounded-2xl border border-slate-300 bg-slate-100 p-4 text-sm text-slate-800" aria-label="Avisos importantes">
      {incluir.map((k) => <p key={k}>{TEXTOS[k]}</p>)}
    </aside>
  )
}

export function Aviso({ tipo = 'info', children }: { tipo?: 'info' | 'alerta' | 'error'; children: React.ReactNode }) {
  const c = tipo === 'error' ? 'border-red-600 bg-red-50 text-red-950'
    : tipo === 'alerta' ? 'border-amber-600 bg-amber-50 text-amber-950'
    : 'border-marca-600 bg-marca-50 text-slate-900'
  return <div role={tipo === 'info' ? 'note' : 'alert'} className={`rounded-xl border-l-4 p-3 text-sm ${c}`}>{children}</div>
}
