import { useState } from 'react'
import { TEXTOS } from './Avisos'
import { Icono } from './Iconos'

interface Props {
  etiquetaBoton: string
  /** En un reporte, sin consentimiento no hay nada que enviar: el botón queda desactivado. */
  obligatorio?: boolean
  /** En los resultados el paso siguiente es el primario; guardar va como secundario. */
  variante?: 'primario' | 'secundario'
  guardado: null | { consentimiento: boolean }
  pendientes: number
  onGuardar: (consentimiento: boolean) => Promise<void>
}

/** Casilla de consentimiento SIN marcar por defecto. Sin marcarla la app funciona igual pero no envía nada. */
export default function Consentimiento({ etiquetaBoton, obligatorio = false, variante = 'primario', guardado, pendientes, onGuardar }: Props) {
  const [ok, setOk] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  if (guardado) {
    return (
      <div role="status" className="rounded-contenedor border-l-[6px] border-riesgo-bajo bg-riesgo-bajo-fondo p-5 text-petroleo">
        <p className="flex items-center gap-2 text-label"><Icono nombre="check" className="h-5 w-5 text-riesgo-bajo" /> Guardado</p>
        <p className="mt-1">
          {guardado.consentimiento
            ? `Se enviará de forma anónima cuando haya internet. Por enviar: ${pendientes}.`
            : 'Quedó solo en tu teléfono. No se enviará nada.'}
        </p>
      </div>
    )
  }
  return (
    <div className="space-y-4 rounded-contenedor bg-blanco p-5 shadow-flota">
      <label className="flex cursor-pointer items-start gap-4">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="casilla mt-0.5" />
        <span>{TEXTOS.consentimiento}</span>
      </label>
      <button type="button" className={`btn ${variante === 'primario' ? 'btn-primario' : 'btn-secundario'}`} disabled={ocupado || (obligatorio && !ok)}
        onClick={async () => { setOcupado(true); try { await onGuardar(ok) } finally { setOcupado(false) } }}>
        {ocupado ? 'Guardando…' : etiquetaBoton}
      </button>
      <p className="text-aux text-petroleo-suave">
        {obligatorio && !ok
          ? 'Marca la casilla para poder enviar el reporte.'
          : 'Sin marcar la casilla, el resultado se guarda solo en tu teléfono y no se envía nada. No pedimos nombre, documento ni dirección.'}
      </p>
    </div>
  )
}
