/**
 * Zancu, la mascota de Arca: un Aedes aegypti amigable que conversa y enseña.
 * Lleva las bandas blancas en las patas del Aedes real (para aprender a reconocerlo) y los colores de la marca.
 * Decorativo (aria-hidden): lo que dice siempre está escrito al lado.
 */
export type EstadoMosquito = 'quieto' | 'habla' | 'feliz' | 'alerta'

const P = '#103E43'
const M = '#F8F5EB'
const B = '#BDE78D'

export default function Mosquito({ estado = 'quieto', tamano = 120, className = '' }: { estado?: EstadoMosquito; tamano?: number; className?: string }) {
  const rapido = estado === 'habla' || estado === 'alerta'
  return (
    <svg viewBox="0 0 200 200" width={tamano} height={tamano} aria-hidden="true" focusable="false"
      className={`mosq-vuela overflow-visible ${className}`}>
      {/* alas */}
      <g className={rapido ? 'ala-rapida' : 'ala-lenta'} style={{ transformOrigin: '86px 104px' }}>
        <path d="M86 104C58 72 22 66 14 84c-8 18 26 34 72 22z" fill="#D3E8E4" fillOpacity=".85" stroke={P} strokeOpacity=".35" strokeWidth="2" />
        <path d="M80 98C58 84 38 80 28 86" stroke={P} strokeOpacity=".25" strokeWidth="1.5" fill="none" />
      </g>
      <g className={rapido ? 'ala-rapida ala-der' : 'ala-lenta ala-der'} style={{ transformOrigin: '114px 104px' }}>
        <path d="M114 104c28-32 64-38 72-20 8 18-26 34-72 22z" fill="#D3E8E4" fillOpacity=".85" stroke={P} strokeOpacity=".35" strokeWidth="2" />
        <path d="M120 98c22-14 42-18 52-12" stroke={P} strokeOpacity=".25" strokeWidth="1.5" fill="none" />
      </g>

      {/* patas con bandas blancas (rasgo del Aedes aegypti) */}
      <g strokeLinecap="round" fill="none">
        {[
          'M90 128c-14 8-26 22-30 40', 'M110 128c14 8 26 22 30 40',
          'M92 132c-8 14-12 30-12 46', 'M108 132c8 14 12 30 12 46',
        ].map((d) => (
          <g key={d}>
            <path d={d} stroke={P} strokeWidth="4" />
            <path d={d} stroke={M} strokeWidth="4" strokeDasharray="3 7" strokeDashoffset="2" />
          </g>
        ))}
      </g>

      {/* cuerpo a rayas */}
      <ellipse cx="100" cy="146" rx="15" ry="30" fill={P} />
      {[130, 142, 154, 166].map((y) => <path key={y} d={`M87 ${y}q13 5 26 0`} stroke={M} strokeWidth="3.5" fill="none" strokeLinecap="round" />)}
      <ellipse cx="100" cy="114" rx="20" ry="14" fill={P} />
      <path d="M92 108l8 6 8-6" stroke={M} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />

      {/* antenas */}
      <path d="M86 52C78 34 70 26 60 22" stroke={P} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M114 52c8-18 16-26 26-30" stroke={P} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <circle cx="59" cy="21" r="5" fill={B} />
      <circle cx="141" cy="21" r="5" fill={B} />

      {/* cabeza */}
      <circle cx="100" cy="74" r="40" fill={P} />
      <ellipse cx="88" cy="60" rx="12" ry="6" fill="#fff" fillOpacity=".12" transform="rotate(-25 88 60)" />

      {/* ojos */}
      <g className={estado === 'quieto' ? 'mosq-parpadea' : undefined} style={{ transformOrigin: '100px 74px' }}>
        <ellipse cx="84" cy="74" rx="14" ry={estado === 'feliz' ? 3 : 15} fill="#fff" />
        <ellipse cx="116" cy="74" rx="14" ry={estado === 'feliz' ? 3 : 15} fill="#fff" />
        {estado !== 'feliz' && (
          <>
            <circle cx="86" cy={estado === 'alerta' ? 72 : 77} r="7.5" fill={P} />
            <circle cx="118" cy={estado === 'alerta' ? 72 : 77} r="7.5" fill={P} />
            <circle cx="89" cy="73.5" r="2.8" fill="#fff" />
            <circle cx="121" cy="73.5" r="2.8" fill="#fff" />
          </>
        )}
      </g>
      {estado === 'alerta' && <path d="M74 56l20 6M126 56l-20 6" stroke={B} strokeWidth="3.5" strokeLinecap="round" />}

      {/* mejillas y boca */}
      <ellipse cx="74" cy="92" rx="6" ry="3.5" fill="#F1C29B" fillOpacity=".85" />
      <ellipse cx="126" cy="92" rx="6" ry="3.5" fill="#F1C29B" fillOpacity=".85" />
      {estado === 'habla'
        ? <ellipse className="mosq-boca" cx="100" cy="95" rx="6" ry="4.5" fill={B} style={{ transformOrigin: '100px 95px' }} />
        : estado === 'alerta'
          ? <ellipse cx="100" cy="96" rx="4" ry="4" fill={B} />
          : <path d="M92 92q8 8 16 0" stroke={B} strokeWidth="3.5" fill="none" strokeLinecap="round" />}

      {/* trompa: corta y redondeada, amigable */}
      <path d="M100 104v10" stroke={B} strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
