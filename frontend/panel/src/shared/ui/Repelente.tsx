/**
 * Repe, el asistente del panel: un frasco de repelente amigable (en la app ciudadana el asistente es Zancu,
 * el mosquito; en el panel de las entidades, el que lo combate). Decorativo (aria-hidden): lo que dice va escrito.
 * Al hablar, la nube de spray se mueve.
 */
export type EstadoRepe = 'quieto' | 'habla' | 'alerta'

const P = '#103E43'
const B = '#BDE78D'
const T = '#287C79'

export default function Repelente({ estado = 'quieto', tamano = 48, className = '' }: { estado?: EstadoRepe; tamano?: number; className?: string }) {
  const habla = estado === 'habla'
  return (
    <svg viewBox="0 0 120 120" width={tamano} height={tamano} aria-hidden="true" focusable="false" className={`repe ${className}`}>
      {/* nube de spray */}
      <g className={habla ? 'repe-spray repe-spray-activo' : 'repe-spray'}>
        {[[96, 22, 3.2], [104, 30, 2.6], [100, 14, 2.2], [110, 20, 2], [108, 38, 1.8], [114, 28, 1.6]].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={T} fillOpacity=".55" />
        ))}
      </g>
      {/* gatillo y boquilla */}
      <path d="M58 22h22a6 6 0 016 6v4H58z" fill={P} />
      <rect x="84" y="24" width="8" height="6" rx="2" fill={P} />
      <path d="M64 32h12v10H64z" fill={P} />
      {/* frasco */}
      <rect x="36" y="40" width="52" height="70" rx="16" fill={B} stroke={P} strokeWidth="4" />
      <rect x="44" y="76" width="36" height="22" rx="6" fill="#fff" fillOpacity=".85" />
      <path d="M50 87h24M50 92h16" stroke={T} strokeWidth="3" strokeLinecap="round" />
      {/* cara */}
      <ellipse cx="53" cy="58" rx="6" ry={estado === 'alerta' ? 6 : 7} fill="#fff" />
      <ellipse cx="71" cy="58" rx="6" ry={estado === 'alerta' ? 6 : 7} fill="#fff" />
      <circle cx="54" cy="59" r="3.4" fill={P} />
      <circle cx="72" cy="59" r="3.4" fill={P} />
      <circle cx="55.3" cy="57.6" r="1.2" fill="#fff" />
      <circle cx="73.3" cy="57.6" r="1.2" fill="#fff" />
      <ellipse cx="46" cy="67" rx="4" ry="2.4" fill="#F1C29B" />
      <ellipse cx="78" cy="67" rx="4" ry="2.4" fill="#F1C29B" />
      {habla
        ? <ellipse className="repe-boca" cx="62" cy="69" rx="4.5" ry="3.5" fill={P} />
        : <path d="M56 67q6 6 12 0" stroke={P} strokeWidth="3" fill="none" strokeLinecap="round" />}
    </svg>
  )
}
