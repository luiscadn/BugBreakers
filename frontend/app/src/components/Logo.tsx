/** Logo oficial: pin petróleo con aro brote y el Aedes aegypti (public/brand/logo.png, proporción 758 × 956). */
export const LOGO_SRC = '/brand/logo.png'
const PROPORCION = 758 / 956

/** Isotipo. `tamano` es el alto en px. */
export function Isotipo({ tamano = 32, className = '' }: { tamano?: number; className?: string }) {
  return (
    <img src={LOGO_SRC} alt="" aria-hidden="true" width={Math.round(tamano * PROPORCION)} height={tamano}
      decoding="async" className={`shrink-0 select-none ${className}`} draggable={false} />
  )
}

/** Isotipo + "Arca" en Manrope 800. */
export default function Logo({ tamano = 30, conTexto = true, className = '' }: { tamano?: number; conTexto?: boolean; className?: string }) {
  return (
    <span translate="no" className={`inline-flex items-center gap-2.5 ${className}`}>
      <Isotipo tamano={tamano} />
      {conTexto
        ? <span className="font-display text-[24px] font-extrabold leading-none tracking-[-0.03em] text-petroleo">Arca</span>
        : <span className="sr-only">Arca</span>}
    </span>
  )
}
