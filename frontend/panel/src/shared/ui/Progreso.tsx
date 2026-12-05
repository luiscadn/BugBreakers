import './Progreso.css'

/** Barra de 0 a 1 con su porcentaje escrito al lado. */
export default function Progreso({ valor, conTexto = true }: { valor: number; conTexto?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, valor)) * 100)
  return (
    <span className="progreso">
      <span className="progreso-pista" role="img" aria-label={`${pct} por ciento`}>
        <span style={{ width: `${pct}%` }} />
      </span>
      {conTexto && <strong>{pct} %</strong>}
    </span>
  )
}
