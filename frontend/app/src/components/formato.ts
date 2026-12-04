export function fechaLarga(iso: string | null | undefined): string {
  if (!iso) return 'sin fecha'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'sin fecha'
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
}

export function fechaHora(iso: string): string {
  const d = new Date(iso)
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(d)
}

export function diasDesde(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? null : Math.floor((Date.now() - t) / 86_400_000)
}

export function rangoEdad(edad: number | null) {
  if (edad === null) return null
  if (edad < 1) return '<1' as const
  if (edad < 5) return '1-4' as const
  if (edad < 15) return '5-14' as const
  if (edad < 45) return '15-44' as const
  if (edad < 65) return '45-64' as const
  return '65+' as const
}
