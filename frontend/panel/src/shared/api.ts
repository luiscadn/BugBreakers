// Cliente HTTP del panel. Rutas y cuerpos: docs/contratos.md, sección 3.
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const CLAVE_SESION = 'panel_sesion'
export const EVENTO_SESION_VENCIDA = 'panel:sesion-vencida'

export type Sesion = { token: string; rol: 'entidad' | 'admin'; municipios: string[]; expira_en: string; email: string }

// La sesión vive en sessionStorage: se borra al cerrar la pestaña y no queda en un computador compartido.
export const sesionGuardada = {
  leer(): Sesion | null {
    try {
      const s = JSON.parse(sessionStorage.getItem(CLAVE_SESION) ?? 'null') as Sesion | null
      return s && new Date(s.expira_en) > new Date() ? s : null
    } catch {
      return null
    }
  },
  guardar: (s: Sesion) => sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s)),
  borrar: () => sessionStorage.removeItem(CLAVE_SESION),
}

export class ErrorApi extends Error {
  constructor(mensaje: string, readonly estado: number) {
    super(mensaje)
  }
}

async function pedir(ruta: string, opciones: RequestInit): Promise<Response> {
  const sesion = sesionGuardada.leer()
  let respuesta: Response
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      ...opciones,
      headers: {
        ...(opciones.body ? { 'Content-Type': 'application/json' } : {}),
        ...(sesion ? { Authorization: `Bearer ${sesion.token}` } : {}),
        ...opciones.headers,
      },
    })
  } catch {
    throw new ErrorApi('No se pudo conectar con la API. Puede tardar un minuto en despertar; intenta de nuevo.', 0)
  }
  if (!respuesta.ok) {
    // Token vencido o inválido en una ruta protegida: se cierra la sesión y el panel vuelve al login.
    if (respuesta.status === 401 && sesion) {
      sesionGuardada.borrar()
      window.dispatchEvent(new Event(EVENTO_SESION_VENCIDA))
    }
    const cuerpo = await respuesta.json().catch(() => null)
    throw new ErrorApi(cuerpo?.detalle ?? `Error ${respuesta.status}`, respuesta.status)
  }
  return respuesta
}

export const api = async <T>(ruta: string, opciones: RequestInit = {}): Promise<T> =>
  (await pedir(ruta, opciones)).json() as Promise<T>

/** Para descargas (CSV): devuelve el archivo tal cual. */
export const apiArchivo = async (ruta: string): Promise<Blob> => (await pedir(ruta, {})).blob()
