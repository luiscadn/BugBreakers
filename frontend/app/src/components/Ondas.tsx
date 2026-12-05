/**
 * Ondas concéntricas: el gesto del logo, como textura de los bloques de marca (fondo petróleo).
 * Decorativas: aria-hidden. Con `animadas`, salen del centro y se desvanecen (sin efecto con menos movimiento).
 */
export default function Ondas({ className = '', animadas = false, color = '#BDE78D' }: { className?: string; animadas?: boolean; color?: string }) {
  if (animadas) {
    return (
      <div aria-hidden="true" className={`pointer-events-none ${className}`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="onda-expande absolute inset-0 rounded-full border-2"
            style={{ borderColor: color, animationDelay: `${i * 0.7}s` }} />
        ))}
      </div>
    )
  }
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 400 400" className={`pointer-events-none ${className}`}>
      {[60, 100, 140, 180].map((r, i) => (
        <circle key={r} cx="200" cy="200" r={r} fill="none" stroke={color} strokeWidth="1.5" strokeOpacity={0.22 - i * 0.04} />
      ))}
    </svg>
  )
}
