// Botón flotante del asistente del panel (Repe, el repelente), en todas las pantallas. Zancu queda en la app.
import { lazy, Suspense, useState } from 'react'
import Repelente from '../../shared/ui/Repelente'
import './Asistente.css'

const ChatAsistente = lazy(() => import('./ChatAsistente'))

export default function Asistente() {
  const [abierto, setAbierto] = useState(false)
  return abierto ? (
    <Suspense fallback={<div className="asis-panel asis-cargando" role="status">Cargando a Repe…</div>}>
      <ChatAsistente onCerrar={() => setAbierto(false)} />
    </Suspense>
  ) : (
    <button type="button" className="asis-boton" onClick={() => setAbierto(true)} aria-label="Abrir el asistente Repe">
      <Repelente tamano={44} estado="quieto" /> <span>Pregúntale a Repe</span>
    </button>
  )
}
