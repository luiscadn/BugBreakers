// Cliente HTTP del panel. Rutas y cuerpos: docs/contratos.md, sección 3.
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const CLAVE_TOKEN = 'panel_token'

export const token = {
  leer: () => sessionStorage.getItem(CLAVE_TOKEN),
  guardar: (t: string) => sessionStorage.setItem(CLAVE_TOKEN, t),
  borrar: () => sessionStorage.removeItem(CLAVE_TOKEN),
}

export async function api<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const t = token.leer()
  const respuesta = await fetch(`${API_URL}${ruta}`, {
    ...opciones,
    headers: {
      'Content-Type': 'application/json',
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
      ...opciones.headers,
    },
  })
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => null)
    throw new Error(cuerpo?.detail ?? `Error ${respuesta.status}`)
  }
  return respuesta.json() as Promise<T>
}
