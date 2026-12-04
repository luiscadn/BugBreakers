/** Cliente HTTP compartido. Sin VITE_API_URL la app trabaja con datos simulados. */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export const hayApi = BASE !== ''

export async function getJson<T>(ruta: string, timeoutMs = 8000): Promise<T> {
  if (!hayApi) throw new Error('API no configurada')
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const r = await fetch(`${BASE}${ruta}`, { signal: ctl.signal })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return (await r.json()) as T
  } finally {
    clearTimeout(t)
  }
}
