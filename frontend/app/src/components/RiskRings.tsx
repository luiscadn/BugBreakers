import { infoNivel, PX_ANILLOS, type NivelAnillos, type TamanoAnillos } from './riesgo'

interface Props {
  nivel: NivelAnillos
  tamano?: TamanoAnillos
  /** Revelado único de dentro hacia fuera (3 × 160 ms). Sin efecto con prefers-reduced-motion. */
  animar?: boolean
  className?: string
  /** Sobre el bloque de marca (petróleo): colores claros del nivel, sin disco de fondo. */
  oscuro?: boolean
  /** Color único para los anillos encendidos (p. ej. el agua de la marca en el inicio). */
  color?: string
}

/** Colores del nivel que se leen sobre petróleo (contraste ≥ 3:1 para gráficos y texto grande). */
export const CLARO: Record<NivelAnillos, string> = { bajo: '#A8D5BA', medio: '#F4D35E', alto: '#F08A6C', sin_datos: '#C9D3D4' }

// Rejilla de 160; el trazo engorda en tamaños pequeños para que se lea a 40 px.
const RADIOS = [36, 52, 68]
const TRAZO: Record<TamanoAnillos, number> = { sm: 9, md: 7, lg: 6 }

/** Tres anillos concéntricos alrededor de un punto con el símbolo del nivel. Siempre va con texto al lado. */
export default function RiskRings({ nivel, tamano = 'md', animar = false, className = '', oscuro = false, color: colorFijo }: Props) {
  const info = infoNivel(nivel)
  const px = PX_ANILLOS[tamano]
  const trazo = TRAZO[tamano]
  const sinDatos = nivel === 'sin_datos'
  const color = colorFijo ?? (oscuro ? CLARO[nivel] : info.texto)
  const apagado = oscuro ? '#F8F5EB' : '#103E43'
  return (
    <svg role="img" aria-label={info.aria} width={px} height={px} viewBox="0 0 160 160"
      className={`shrink-0 ${className}`} focusable="false">
      {RADIOS.map((r, i) => {
        const encendido = i < info.anillos
        return (
          <circle key={r} cx="80" cy="80" r={r} fill="none"
            stroke={sinDatos ? color : encendido ? color : apagado}
            strokeOpacity={sinDatos ? 0.9 : encendido ? 1 : oscuro ? 0.16 : 0.14}
            strokeWidth={trazo}
            strokeLinecap="round"
            strokeDasharray={sinDatos ? `0.1 ${trazo * 2.1}` : undefined}
            className={animar ? 'anillo-revela' : undefined}
            style={animar ? { animationDelay: `${(i + 1) * 160}ms` } : undefined} />
        )
      })}
      <g className={animar ? 'anillo-revela' : undefined}>
        <circle cx="80" cy="80" r="22" fill={color} />
        <Simbolo nivel={nivel} relleno={oscuro ? '#103E43' : '#FFFFFF'} />
      </g>
    </svg>
  )
}

function Simbolo({ nivel, relleno }: { nivel: NivelAnillos; relleno: string }) {
  const f = relleno
  if (nivel === 'bajo') return <circle cx="80" cy="80" r="8" fill={f} />
  if (nivel === 'medio') return <path d="M80 68l11 19H69z" fill={f} />
  if (nivel === 'alto') return <rect x="70" y="70" width="20" height="20" rx="2" fill={f} />
  return (
    <text x="80" y="90" textAnchor="middle" fill={f} fontFamily="Manrope, system-ui, sans-serif" fontWeight="800" fontSize="30">?</text>
  )
}
