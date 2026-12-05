export type EstadoEnvio = 'al_dia' | 'pendientes' | 'enviando' | 'sin_internet' | 'error'

export interface EntradaEnvio {
  enLinea: boolean
  pendientes: number
  enviando: boolean
  errorEnvio: boolean
}

/** Deriva el estado de la píldora de la barra superior (DESIGN.md, "Estado de conexión y envío"). */
export function estadoEnvio({ enLinea, pendientes, enviando, errorEnvio }: EntradaEnvio): EstadoEnvio {
  if (!enLinea) return 'sin_internet'
  if (enviando && pendientes > 0) return 'enviando'
  if (errorEnvio && pendientes > 0) return 'error'
  if (pendientes > 0) return 'pendientes'
  return 'al_dia'
}

export function textoEnvio(estado: EstadoEnvio, pendientes: number): string {
  switch (estado) {
    case 'al_dia': return 'Al día'
    case 'pendientes': return `${pendientes} por enviar`
    case 'enviando': return 'Enviando…'
    case 'sin_internet': return 'Sin internet'
    case 'error': return 'No se pudo enviar'
  }
}
