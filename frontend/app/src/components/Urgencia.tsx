import type { ReactNode } from 'react'

/** Sello de urgencia sanitaria: octágono con "!". Es otra cosa que el riesgo: no usa anillos. */
export function SelloUrgencia({ tamano = 40 }: { tamano?: number }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 40 40" aria-hidden="true" focusable="false" className="shrink-0">
      <path d="M13 3h14l10 10v14L27 37H13L3 27V13z" fill="#A61B29" />
      <path d="M20 11v12M20 28.5v.01" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  )
}

/** Bloque de urgencia: fondo rojo suave, borde izquierdo de 6 px, sello y mensaje. No dice "riesgo". */
export default function BloqueUrgencia({ titulo, children, principal = false }: { titulo: string; children?: ReactNode; principal?: boolean }) {
  const Titulo = principal ? 'h1' : 'h2'
  return (
    <section role="alert" className="rounded-contenedor border-l-[6px] border-urgencia bg-urgencia-fondo p-5 text-petroleo">
      <div className="flex items-start gap-3">
        <SelloUrgencia />
        <Titulo className="font-display text-h1 text-urgencia">{titulo}</Titulo>
      </div>
      {children && <div className="mt-4 space-y-4">{children}</div>}
    </section>
  )
}
