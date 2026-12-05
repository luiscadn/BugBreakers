// Sesión del panel: quién entró, con qué rol y qué municipios puede ver.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { EVENTO_SESION_VENCIDA, api, sesionGuardada, type Sesion } from './api'

type Contexto = {
  sesion: Sesion | null
  entrar: (email: string, clave: string) => Promise<void>
  salir: () => void
}
const ContextoSesion = createContext<Contexto | null>(null)

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(() => sesionGuardada.leer())
  const consultas = useQueryClient()

  const salir = useCallback(() => {
    sesionGuardada.borrar()
    setSesion(null)
    consultas.clear() // nada de lo que vio un usuario queda en memoria para el siguiente
  }, [consultas])

  const entrar = useCallback(async (email: string, clave: string) => {
    const r = await api<Omit<Sesion, 'email'>>('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, clave }),
    })
    const nueva = { ...r, email: email.trim().toLowerCase() }
    sesionGuardada.guardar(nueva)
    setSesion(nueva)
  }, [])

  useEffect(() => {
    window.addEventListener(EVENTO_SESION_VENCIDA, salir)
    return () => window.removeEventListener(EVENTO_SESION_VENCIDA, salir)
  }, [salir])

  const valor = useMemo(() => ({ sesion, entrar, salir }), [sesion, entrar, salir])
  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>
}

export function useSesion(): Contexto {
  const c = useContext(ContextoSesion)
  if (!c) throw new Error('useSesion se usa dentro de ProveedorSesion')
  return c
}

/** Envuelve las rutas del panel: sin sesión, manda al login y recuerda a dónde se iba. */
export function RutaProtegida() {
  const { sesion } = useSesion()
  const ubicacion = useLocation()
  return sesion ? <Outlet /> : <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />
}
