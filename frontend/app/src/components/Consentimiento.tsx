import { useState } from 'react'
import { TEXTOS } from './Avisos'
import { Icono } from './Iconos'
import { useEnLinea } from './useEnLinea'

interface Props {
  etiquetaBoton: string
  /** Si se da, el botón dice esto cuando hay consentimiento e internet (p. ej. "Enviar reporte"). */
  etiquetaConEnvio?: string
  /** En un reporte, sin consentimiento no hay nada que enviar: el botón queda desactivado. */
  obligatorio?: boolean
  /** En los resultados el paso siguiente es el primario; guardar va como secundario. */
  variante?: 'primario' | 'secundario'
  guardado: null | { consentimiento: boolean }
  pendientes: number
  onGuardar: (consentimiento: boolean) => Promise<void>
}

/** Casilla de consentimiento SIN marcar por defecto. Sin marcarla la app funciona igual pero no envía nada. */
export default function Consentimiento({ etiquetaBoton, etiquetaConEnvio, obligatorio = false, variante = 'primario', guardado, pendientes, onGuardar }: Props) {
  const [ok, setOk] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const enLinea = useEnLinea()

  if (guardado) {
    return (
      <div role="status" className="rounded-contenedor border-l-[6px] border-riesgo-bajo bg-riesgo-bajo-fondo p-5 text-petroleo">
        <p className="flex items-center gap-2 text-label"><Icono nombre="check" className="h-5 w-5 text-riesgo-bajo" />Guardado en tu teléfono</p>
        <p className="mt-1">
          {!guardado.consentimiento
            ? 'Quedó solo en tu teléfono. No se enviará nada.'
            : pendientes === 0
              ? 'Ya se envió de forma anónima.'
              : enLinea
                ? 'Se enviará de forma anónima en unos segundos.'
                : 'Se enviará de forma anónima cuando haya internet.'}
        </p>
      </div>
    )
  }

  const ayuda = obligatorio && !ok
    ? 'Marca la casilla para poder enviar el reporte.'
    : 'Sin marcar la casilla, todo queda solo en tu teléfono y no se envía nada. No pedimos nombre, documento ni dirección.'
  const etiqueta = ok && enLinea && etiquetaConEnvio ? etiquetaConEnvio : etiquetaBoton
  return (
    <div className="space-y-4 rounded-contenedor bg-blanco p-5">
      <label className="flex cursor-pointer items-start gap-4">
        <input type="checkbox" name="consentimiento" checked={ok} onChange={(e) => setOk(e.target.checked)} className="casilla mt-0.5" />
        <span>{TEXTOS.consentimiento}</span>
      </label>
      <button type="button" className={`btn ${variante === 'primario' ? 'btn-primario' : 'btn-secundario'}`}
        disabled={ocupado || (obligatorio && !ok)} aria-describedby="consentimiento-ayuda"
        onClick={async () => { setOcupado(true); try { await onGuardar(ok) } finally { setOcupado(false) } }}>
        {ocupado ? 'Guardando…' : etiqueta}
      </button>
      <p id="consentimiento-ayuda" className="text-aux text-petroleo-suave">{ayuda}</p>
    </div>
  )
}
