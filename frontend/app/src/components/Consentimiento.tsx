import { useState } from 'react'
import { TEXTOS } from './Avisos'

interface Props {
  etiquetaBoton: string
  /** En un reporte, sin consentimiento no hay nada que enviar: el botón queda desactivado. */
  obligatorio?: boolean
  guardado: null | { consentimiento: boolean }
  pendientes: number
  onGuardar: (consentimiento: boolean) => Promise<void>
}

/** Casilla de consentimiento SIN marcar por defecto. Sin marcarla la app funciona igual pero no envía nada. */
export default function Consentimiento({ etiquetaBoton, obligatorio = false, guardado, pendientes, onGuardar }: Props) {
  const [ok, setOk] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  if (guardado) {
    return (
      <div role="status" className="tarjeta border-emerald-600 bg-emerald-50">
        <p className="font-bold text-emerald-950">✓ Guardado</p>
        <p className="mt-1 text-sm text-emerald-950">
          {guardado.consentimiento
            ? `Se enviará de forma anónima cuando haya internet. Pendientes por enviar: ${pendientes}.`
            : 'Quedó solo en tu teléfono. No se enviará nada.'}
        </p>
      </div>
    )
  }
  return (
    <div className="tarjeta space-y-3">
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)}
          className="mt-1 h-6 w-6 shrink-0 accent-marca-600" />
        <span className="text-base">{TEXTOS.consentimiento}</span>
      </label>
      <button type="button" className="btn btn-primario" disabled={ocupado || (obligatorio && !ok)}
        onClick={async () => { setOcupado(true); try { await onGuardar(ok) } finally { setOcupado(false) } }}>
        {ocupado ? 'Guardando…' : etiquetaBoton}
      </button>
      <p className="text-sm text-slate-600">
        {obligatorio && !ok
          ? 'Marca la casilla para poder enviar el reporte.'
          : 'Sin marcar la casilla, el resultado se guarda solo en tu teléfono y no se envía nada. No pedimos nombre, documento ni dirección.'}
      </p>
    </div>
  )
}
