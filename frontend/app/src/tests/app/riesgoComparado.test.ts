import { describe, expect, it } from 'vitest'
import type { RiesgoMunicipio } from '../../api/normalizarRiesgo'
import { riesgoComparado } from '../../api/riesgoComparado'

const muni = (cod: string, probabilidad: number): RiesgoMunicipio =>
  ({ cod, nombre: cod, probabilidad, nivel: 'alto', casos4s: null, incidencia100k: null })
const dpto = (ps: number[]) => Object.fromEntries(ps.map((p, i) => [`7600${i}`, muni(`7600${i}`, p)]))

describe('riesgoComparado', () => {
  it('reparte en tercios aunque el modelo ponga a todos en "alto"', () => {
    const r = riesgoComparado(dpto([0.9, 0.85, 0.8, 0.7, 0.6, 0.5]))!
    expect(Object.values(r.grupo)).toEqual(['mayor', 'mayor', 'medio', 'medio', 'menor', 'menor'])
    expect(r.puesto['76000']).toBe(1)
    expect(r.puesto['76005']).toBe(6)
    expect(r.total).toBe(6)
  })

  it('los empates comparten puesto y grupo', () => {
    const r = riesgoComparado(dpto([0.9, 0.9, 0.9, 0.5, 0.4, 0.3]))!
    expect([r.grupo['76000'], r.grupo['76001'], r.grupo['76002']]).toEqual(['mayor', 'mayor', 'mayor'])
    expect([r.puesto['76000'], r.puesto['76002'], r.puesto['76003']]).toEqual([1, 1, 4])
  })

  it('no compara con menos de 3 municipios ni cuando todos tienen la misma probabilidad', () => {
    expect(riesgoComparado(dpto([0.9, 0.2]))).toBeNull()
    expect(riesgoComparado(dpto([0.7, 0.7, 0.7, 0.7]))).toBeNull()
    expect(riesgoComparado({})).toBeNull()
  })
})
