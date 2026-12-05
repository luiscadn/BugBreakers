import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cargarMunicipios } from '../api/municipios'
import {
  EVENTO_ENVIO_INICIADO, EVENTO_REGISTROS, iniciarAutoSync, paqueteMunicipio, pendientes as contarPendientes,
  redondearCeldaGeo, ubicacionActual, verificarManifiestoModelos, type DetalleFinEnvio, type PaqueteLocal,
} from '../services'
import type { Municipio } from '../types'
import { conNivelComparado } from '../logic/riesgoComparado'

const CLAVE_MUNICIPIO = 'alerta-dengue:municipio'

interface Estado {
  municipio: Municipio | null
  /** Celda de ~1 km (2 decimales) de donde está la persona; nunca la coordenada exacta. */
  celda: string | null
  paquete: PaqueteLocal | null
  /** true si el paquete tiene más de 14 días (hay que abrir la app con internet). */
  paqueteDesactualizado: boolean
  cargandoPaquete: boolean
  errorPaquete: string | null
  pendientes: number
  /** true mientras hay un envío en curso (se deriva del evento "online" y del resultado del sync). */
  enviando: boolean
  /** true si el último intento de envío falló por la red. */
  errorEnvio: boolean
  elegirMunicipio: (m: Municipio) => void
  usarMiUbicacion: () => Promise<void>
  olvidarMunicipio: () => void
}

const Ctx = createContext<Estado | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [municipio, setMunicipio] = useState<Municipio | null>(null)
  const [celda, setCelda] = useState<string | null>(null)
  const [paquete, setPaquete] = useState<PaqueteLocal | null>(null)
  const [paqueteDesactualizado, setDesactualizado] = useState(false)
  const [cargandoPaquete, setCargando] = useState(false)
  const [errorPaquete, setError] = useState<string | null>(null)
  const [pendientes, setPendientes] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState(false)

  // Municipio recordado de la visita anterior.
  useEffect(() => {
    const cod = localStorage.getItem(CLAVE_MUNICIPIO)
    if (!cod) return
    cargarMunicipios().then((l) => {
      const m = l.find((x) => x.cod === cod)
      if (m) { setMunicipio(m); setCelda(redondearCeldaGeo(m.lat, m.lon)) }
    }).catch(() => undefined)
  }, [])

  // Paquete del municipio (offline-first: caché de 24 h en IndexedDB, red si hay internet).
  useEffect(() => {
    if (!municipio) { setPaquete(null); setDesactualizado(false); return }
    let vigente = true
    setCargando(true); setError(null)
    paqueteMunicipio(municipio.cod)
      .then((r) => {
        if (!vigente) return
        // Riesgo comparado: el nivel sale de la probabilidad frente a los demás municipios (logic/riesgoComparado.ts).
        setPaquete(r.paquete ? { ...r.paquete, prediccion_vigente: conNivelComparado(r.paquete.prediccion_vigente, r.paquete.variables_fijas?.altitud_m) } : null)
        setDesactualizado(r.desactualizado)
        if (!r.paquete) {
          setError(navigator.onLine
            ? 'Todavía no hay datos de tu municipio. Intenta de nuevo en un rato.'
            : 'Sin internet y sin datos guardados de tu municipio. Ábrela una vez con internet para usarla sin conexión.')
        }
      })
      .catch(() => {
        if (!vigente) return
        setPaquete(null); setDesactualizado(false)
        setError('No pudimos cargar los datos de tu municipio.')
      })
      .finally(() => vigente && setCargando(false))
    return () => { vigente = false }
  }, [municipio])

  // Envío automático (al abrir y al volver el internet) y revisión de versiones de modelos.
  useEffect(() => {
    const alVolverInternet = () => setEnviando(true)
    // Envío manual (Mis datos): enciende "Enviando…" y al terminar refleja el error_red del resultado.
    const alIniciarEnvio = () => setEnviando(true)
    const alTerminarEnvio = (e: Event) => {
      const detalle = (e as CustomEvent<DetalleFinEnvio | undefined>).detail
      if (!detalle) return
      setEnviando(false)
      setErrorEnvio(detalle.errorRed)
    }
    window.addEventListener('online', alVolverInternet)
    window.addEventListener(EVENTO_ENVIO_INICIADO, alIniciarEnvio)
    window.addEventListener(EVENTO_REGISTROS, alTerminarEnvio)
    const pararAuto = iniciarAutoSync((r) => {
      setPendientes(r.pendientes)
      setEnviando(false)
      setErrorEnvio(Boolean(r.error_red))
    })
    const parar = () => {
      pararAuto()
      window.removeEventListener('online', alVolverInternet)
      window.removeEventListener(EVENTO_ENVIO_INICIADO, alIniciarEnvio)
      window.removeEventListener(EVENTO_REGISTROS, alTerminarEnvio)
    }
    verificarManifiestoModelos().catch(() => undefined)
    return parar
  }, [])

  // Contador de "pendientes por enviar", siempre visible.
  const refrescar = useCallback(() => { contarPendientes().then(setPendientes).catch(() => undefined) }, [])
  useEffect(() => {
    refrescar()
    window.addEventListener(EVENTO_REGISTROS, refrescar)
    window.addEventListener('online', refrescar)
    return () => {
      window.removeEventListener(EVENTO_REGISTROS, refrescar)
      window.removeEventListener('online', refrescar)
    }
  }, [refrescar])

  const elegirMunicipio = useCallback((m: Municipio) => {
    localStorage.setItem(CLAVE_MUNICIPIO, m.cod)
    setMunicipio(m); setCelda(redondearCeldaGeo(m.lat, m.lon))
  }, [])

  const usarMiUbicacion = useCallback(async () => {
    const u = await ubicacionActual()
    if (u.fuente === 'sin_ubicacion') {
      throw new Error('No pudimos usar tu ubicación. Activa el GPS y da el permiso, o elige tu municipio en la lista.')
    }
    const m = u.cod_divipola
      ? (await cargarMunicipios().catch(() => [] as Municipio[])).find((x) => x.cod === u.cod_divipola)
      : undefined
    if (!m) throw new Error('No encontramos tu municipio. Elígelo en la lista.')
    localStorage.setItem(CLAVE_MUNICIPIO, m.cod)
    setMunicipio(m); setCelda(u.celda_geo)
  }, [])

  const olvidarMunicipio = useCallback(() => {
    localStorage.removeItem(CLAVE_MUNICIPIO)
    setMunicipio(null); setCelda(null); setPaquete(null); setDesactualizado(false)
  }, [])

  const valor = useMemo(
    () => ({ municipio, celda, paquete, paqueteDesactualizado, cargandoPaquete, errorPaquete, pendientes, enviando, errorEnvio, elegirMunicipio, usarMiUbicacion, olvidarMunicipio }),
    [municipio, celda, paquete, paqueteDesactualizado, cargandoPaquete, errorPaquete, pendientes, enviando, errorEnvio, elegirMunicipio, usarMiUbicacion, olvidarMunicipio],
  )
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useApp(): Estado {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp debe usarse dentro de AppStateProvider')
  return v
}
