import { Icono } from './Iconos'
import { textoEnvio, type EstadoEnvio } from './estadoEnvio'

export const CLASE_PILDORA: Record<EstadoEnvio, string> = {
  al_dia: 'pildora-agua',
  pendientes: 'pildora-borde',
  enviando: 'pildora-agua',
  sin_internet: 'pildora-gris',
  error: 'pildora-error',
}

/** Píldora de estado de conexión y envío (DESIGN.md): texto siempre visible, el color solo refuerza. */
export default function PildoraEstado({ estado, pendientes }: { estado: EstadoEnvio; pendientes: number }) {
  return (
    <span role="status" aria-live="polite" className={`pildora ${CLASE_PILDORA[estado]}`}>
      {(estado === 'al_dia' || estado === 'enviando') && (
        <span aria-hidden="true" className={`punto ${estado === 'enviando' ? 'punto-pulso' : ''}`} />
      )}
      {estado === 'sin_internet' && <Icono nombre="nube" className="h-4 w-4" />}
      {estado === 'error' && <Icono nombre="alerta" className="h-4 w-4" />}
      {textoEnvio(estado, pendientes)}
    </span>
  )
}
