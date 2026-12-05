/**
 * Isotipo de Dengue en Claro: pin petróleo con ondas (anillo brote) alrededor de un Aedes aegypti
 * con marcas claras en patas y cuerpo. Viewbox 48; legible desde 24 px.
 * La misma geometría está en public/icons/*.svg y public/favicon.svg.
 */
export function Isotipo({ tamano = 32, className = '' }: { tamano?: number; className?: string }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 48 48" aria-hidden="true" focusable="false" className={`shrink-0 ${className}`}>
      <path d="M24 46C24 46 8 32 8 19a16 16 0 0132 0c0 13-16 27-16 27z" fill="#103E43" />
      <circle cx="24" cy="19" r="14" fill="none" stroke="#BDE78D" strokeOpacity="0.45" strokeWidth="1.6" />
      <circle cx="24" cy="19" r="10.5" fill="none" stroke="#BDE78D" strokeWidth="2.4" />
      {/* Mosquito: patas, cuerpo, cabeza y probóscide en marfil; marcas en petróleo */}
      <g stroke="#F8F5EB" strokeLinecap="round" strokeWidth="1.5" fill="none">
        <path d="M22 15.5L17.5 12.5M22 17L16.5 17.5M22.5 18.5L18.5 23M26 15.5L30.5 12.5M26 17L31.5 17.5M25.5 18.5L29.5 23M24 12.2V9.8" />
      </g>
      <circle cx="24" cy="13.2" r="1.3" fill="#F8F5EB" />
      <circle cx="24" cy="16" r="2.3" fill="#F8F5EB" />
      <rect x="22.4" y="17.6" width="3.2" height="8.6" rx="1.6" fill="#F8F5EB" />
      <path d="M22.4 21.2h3.2M22.6 24h2.8" stroke="#103E43" strokeWidth="1" />
      <path d="M17.2 13.4l-1.6-.8M16.4 18l-1.8.2M18.2 22.4l-.9 1.3" stroke="#103E43" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  )
}

/** Isotipo + palabra "Dengue en Claro" en Manrope 800. */
export default function Logo({ tamano = 28, conTexto = true, className = '' }: { tamano?: number; conTexto?: boolean; className?: string }) {
  return (
    <span translate="no" className={`inline-flex items-center gap-2 ${className}`}>
      <Isotipo tamano={tamano} />
      {conTexto
        ? <span className="font-display text-[18px] font-extrabold leading-none tracking-[-0.02em] text-petroleo">Dengue en Claro</span>
        : <span className="sr-only">Dengue en Claro</span>}
    </span>
  )
}
