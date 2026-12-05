import { useEffect, useId, useRef, type ReactNode } from 'react'

const FOCALIZABLES = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface Props {
  titulo: string
  onCerrar: () => void
  children: ReactNode
}

/** Hoja inferior modal: atrapa el foco, Escape o tocar fuera la cierra y al cerrar devuelve el foco a quien la abrió.
 *  Se monta solo mientras está abierta (el padre decide con un condicional). */
export default function HojaInferior({ titulo, onCerrar, children }: Props) {
  const id = useId()
  const hoja = useRef<HTMLDivElement>(null)
  // El cierre llega por ref para que un padre que se vuelve a renderizar no reinicie el foco.
  const cerrar = useRef(onCerrar)
  cerrar.current = onCerrar

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null
    const nodo = hoja.current
    // Foco inicial: el primer botón de la hoja, que debe ser la opción segura ("Cancelar").
    nodo?.querySelector<HTMLElement>(FOCALIZABLES)?.focus()
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); cerrar.current(); return }
      if (e.key !== 'Tab' || !nodo) return
      const items = Array.from(nodo.querySelectorAll<HTMLElement>(FOCALIZABLES))
      if (items.length === 0) return
      const primero = items[0]
      const ultimo = items[items.length - 1]
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus() }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus() }
    }
    document.addEventListener('keydown', alTeclear)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', alTeclear)
      document.body.style.overflow = overflow
      previo?.focus?.()
    }
  }, [])

  return (
    <>
      <div className="hoja-fondo" onClick={onCerrar} aria-hidden="true" />
      <div ref={hoja} role="dialog" aria-modal="true" aria-labelledby={id} className="hoja">
        <h2 id={id} className="text-h2">{titulo}</h2>
        <div className="mt-2 space-y-4">{children}</div>
      </div>
    </>
  )
}
