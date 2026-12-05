// Descarga de tablas en Excel (.xlsx) desde el navegador, con write-excel-file. La librería se carga al pulsar el
// botón, no al abrir el panel. La primera fila es el encabezado: queda en negrita, con fondo y fija al bajar.
export type Celda = string | number | null | undefined

/** Ancho de cada columna según su texto más largo, entre 8 y 45 caracteres. */
export function anchos(filas: Celda[][]): { width: number }[] {
  return (filas[0] ?? []).map((_, i) => ({
    width: Math.min(45, Math.max(8, ...filas.map((f) => String(f[i] ?? '').length + 2))),
  }))
}

export async function descargarXlsx(nombre: string, filas: Celda[][], hoja = 'Datos'): Promise<void> {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const [cab = [], ...resto] = filas
  const datos = [
    cab.map((v) => ({ value: String(v ?? ''), fontWeight: 'bold' as const, color: '#FFFFFF', backgroundColor: '#02484B' })),
    // Vacío o null = celda vacía (en el panel, también los conteos ocultos de 1 a 4).
    ...resto.map((f) => f.map((v) => (v == null || v === '' ? null : v))),
  ]
  await writeExcelFile(datos, { sheet: hoja.slice(0, 31), columns: anchos(filas), stickyRowsCount: 1 }).toFile(nombre)
}
