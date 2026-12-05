/** Helpers puros de Centros y Mis datos (con prueba en src/tests/app/). */

export interface PuntoCentro { nombre: string; direccion?: string | null; lat: number | null; lon: number | null }

/** Enlace a Google Maps con ruta; sin coordenadas, búsqueda por nombre, dirección y municipio. */
export function enlaceComoLlegar(c: PuntoCentro, muni: string): string {
  if (c.lat !== null && c.lon !== null) return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`
  const q = encodeURIComponent([c.nombre, c.direccion, muni].filter(Boolean).join(', '))
  return `https://www.google.com/maps/search/?api=1&query=${q}`
}

/** Alternativa libre (OpenStreetMap); solo si hay coordenadas. */
export function enlaceOpenStreetMap(c: PuntoCentro): string | null {
  return c.lat !== null && c.lon !== null ? `https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=17/${c.lat}/${c.lon}` : null
}

/** "tel:" solo con dígitos (y un + inicial). Devuelve null si el teléfono no sirve para marcar. */
export function enlaceLlamar(telefono: string | null | undefined): string | null {
  if (!telefono) return null
  const t = telefono.trim()
  const digitos = t.replace(/\D/g, '')
  if (digitos.length < 3) return null
  return `tel:${t.startsWith('+') ? '+' : ''}${digitos}`
}

export function textoDistancia(km: number | null): string {
  if (km === null) return 'Distancia no disponible'
  return `A ${km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`} de tu zona`
}

export interface ResumenSync { aceptados: number; rechazados: number; pendientes: number; error_red?: string }

/** Mensaje de "Enviar ahora": siempre muestra aceptados, rechazados y pendientes. */
export function resumenEnvio(r: ResumenSync): { tipo: 'info' | 'alerta'; texto: string } {
  const cuentas = `Aceptados: ${r.aceptados}. Rechazados: ${r.rechazados}. Pendientes: ${r.pendientes}.`
  if (r.error_red) return { tipo: 'alerta', texto: `No pudimos conectar con el servidor (${r.error_red}). ${cuentas} Se reintentará solo cuando haya internet.` }
  if (r.rechazados > 0) return { tipo: 'alerta', texto: `Algunos registros no se pudieron enviar; míralos abajo. ${cuentas}` }
  if (r.aceptados === 0 && r.pendientes === 0) return { tipo: 'info', texto: `No había nada por enviar. ${cuentas}` }
  return { tipo: 'info', texto: `Envío listo. ${cuentas}` }
}
