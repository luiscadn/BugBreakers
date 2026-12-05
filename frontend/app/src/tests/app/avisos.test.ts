import { describe, expect, it } from 'vitest'
import { CLAVE_MENSAJE, TEXTOS } from '../../components/Avisos'
import { mensajes } from '../../services'

// Los textos obligatorios están copiados en Avisos.tsx (lo exige la prueba de Isabella);
// esta prueba vigila que la copia no se separe del catálogo de la lógica (simulada o real).
describe('Avisos: textos obligatorios iguales al catálogo de la lógica', () => {
  const m = mensajes() as Record<string, string>
  it.each(Object.keys(TEXTOS) as (keyof typeof TEXTOS)[])('%s', (k) => {
    expect(TEXTOS[k]).toBe(m[CLAVE_MENSAJE[k]])
  })
})
