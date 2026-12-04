import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cargarMunicipios, celdaGeo } from '../api/municipios'
import { paqueteMunicipio, pendientes as contarPendientes, ubicacionActual } from '../services'
import type { Municipio, PaqueteMunicipio } from '../types'

const CLAVE_MUNICIPIO = 'alerta-dengue:municipio'

interface Estado {
  municipio: Municipio | null
  /** Celda de ~1 km (2 decimales) de donde está la persona; nunca la coordenada exacta. */
  celda: string | null
  paquete: PaqueteMunicipio | null
  cargandoPaquete: boolean
  errorPaquete: string | null
  pendientes: number
  elegirMunicipio: (m: Municipio) => void
  usarMiUbicacion: () => Promise<void>
  olvidarMunicipio: () => void
}

const Ctx = createContext<Estado | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [municipio, setMunicipio] = useState<Municipio | null>(null)
  const [celda, setCelda] = useState<string | null>(null)
  const [paquete, setPaquete] = useState<PaqueteMunicipio | null>(null)
  const [cargandoPaquete, setCargando] = useState(false)
  const [errorPaquete, setError] = useState<string | null>(null)
  const [pendientes, setPendientes] = useState(0)

  // Municipio recordado de la visita anterior.
  useEffect(() => {
    const cod = localStorage.getItem(CLAVE_MUNICIPIO)
    if (!cod) return
    cargarMunicipios().then((l) => {
      const m = l.find((x) => x.cod === cod)
      if (m) { setMunicipio(m); setCelda(celdaGeo(m.lat, m.lon)) }
    }).catch(() => undefined)
  }, [])

  // Paquete del municipio (offline-first: lo resuelve services).
  useEffect(() => {
    if (!municipio) { setPaquete(null); return }
    let vigente = true
    setCargando(true); setError(null)
    paqueteMunicipio(municipio.cod)
      .then((p) => vigente && setPaquete(p))
      .catch(() => vigente && (setPaquete(null), setError('No pudimos cargar los datos de tu municipio.')))
      .finally(() => vigente && setCargando(false))
    return () => { vigente = false }
  }, [municipio])

  // Contador de "pendientes por enviar", siempre visible.
  const refrescar = useCallback(() => { contarPendientes().then(setPendientes).catch(() => undefined) }, [])
  useEffect(() => {
    refrescar()
    window.addEventListener('registros-cambiaron', refrescar)
    window.addEventListener('online', refrescar)
    return () => {
      window.removeEventListener('registros-cambiaron', refrescar)
      window.removeEventListener('online', refrescar)
    }
  }, [refrescar])

  const elegirMunicipio = useCallback((m: Municipio) => {
    localStorage.setItem(CLAVE_MUNICIPIO, m.cod)
    setMunicipio(m); setCelda(celdaGeo(m.lat, m.lon))
  }, [])

  const usarMiUbicacion = useCallback(async () => {
    const u = await ubicacionActual()
    const m = (await cargarMunicipios()).find((x) => x.cod === u.cod_divipola)
    if (!m) throw new Error('No encontramos tu municipio. Elígelo en la lista.')
    localStorage.setItem(CLAVE_MUNICIPIO, m.cod)
    setMunicipio(m); setCelda(u.celda_geo)
  }, [])

  const olvidarMunicipio = useCallback(() => {
    localStorage.removeItem(CLAVE_MUNICIPIO)
    setMunicipio(null); setCelda(null); setPaquete(null)
  }, [])

  const valor = useMemo(
    () => ({ municipio, celda, paquete, cargandoPaquete, errorPaquete, pendientes, elegirMunicipio, usarMiUbicacion, olvidarMunicipio }),
    [municipio, celda, paquete, cargandoPaquete, errorPaquete, pendientes, elegirMunicipio, usarMiUbicacion, olvidarMunicipio],
  )
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useApp(): Estado {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp debe usarse dentro de AppStateProvider')
  return v
}
