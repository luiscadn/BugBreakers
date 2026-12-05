// Botón flotante del asistente (Zancu para entidades), en todas las pantallas del panel.
import { lazy, Suspense, useState } from 'react'
import Mosquito from '@app/components/Mosquito'
import './Asistente.css'

const ChatAsistente = lazy(() => import('./ChatAsistente'))

export default function Asistente() {
  const [abierto, setAbierto] = useState(false)
  return abierto ? (
    <Suspense fallback={<div className="asis-panel asis-cargando" role="status">Cargando a Zancu…</div>}>
      <ChatAsistente onCerrar={() => setAbierto(false)} />
    </Suspense>
  ) : (
    <button type="button" className="asis-boton" onClick={() => setAbierto(true)} aria-label="Abrir el asistente Zancu">
      <Mosquito tamano={44} estado="quieto" /> <span>Pregúntale a Zancu</span>
    </button>
  )
}
