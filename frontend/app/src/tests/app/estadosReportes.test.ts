import { describe, expect, it } from 'vitest'
import { enLotes, normalizarEstados, TEXTO_ESTADO } from '../../api/normalizarEstados'

describe('estado de mis reportes', () => {
  it('conserva solo estados conocidos', () => {
    const r = normalizarEstados({ estados: { a: 'atendido', b: 'recibido', c: 'inventado', d: 7 } })
    expect(r).toEqual({ a: 'atendido', b: 'recibido' })
  })

  it('una respuesta sin "estados" es un error, no un "sin novedades"', () => {
    expect(() => normalizarEstados({})).toThrow()
    expect(() => normalizarEstados(null)).toThrow()
  })

  it('parte los ids en lotes de 50, el máximo de la API', () => {
    const lotes = enLotes(Array.from({ length: 120 }, (_, i) => i))
    expect(lotes.map((l) => l.length)).toEqual([50, 50, 20])
    expect(enLotes([])).toEqual([])
  })

  it('cada estado tiene palabra y explicación, y ninguna habla de diagnóstico', () => {
    for (const e of Object.values(TEXTO_ESTADO)) {
      expect(e.t.length).toBeGreaterThan(3)
      expect(`${e.t} ${e.detalle}`).not.toMatch(/tienes dengue|diagn/i)
    }
  })
})
