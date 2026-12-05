import { describe, expect, it } from 'vitest'
import { cajaCeldas, celdas, zonasPorRevisar } from '../features/gestion-reportes/celdas'

const r3 = (x: number) => Math.round(x * 1000) / 1000

describe('celdas de reportes', () => {
  const rs = [
    { celda_geo: '3.45,-76.53', estado: 'atendido', tipo: 'criadero' },
    { celda_geo: '3.45,-76.53', estado: 'recibido', tipo: 'casos_en_zona' },
    { celda_geo: '4.08,-76.19', estado: 'descartado', tipo: 'criadero' },
    { celda_geo: null, estado: 'recibido', tipo: 'criadero' },
    { celda_geo: 'malo', estado: 'recibido', tipo: 'criadero' },
  ] as const

  it('agrupa por celda, cuenta y elige el estado más urgente; ignora sin zona', () => {
    const cs = celdas([...rs])
    expect(cs.map((c) => [c.id, c.total, c.urgente])).toEqual([
      ['3.45,-76.53', 2, 'recibido'],
      ['4.08,-76.19', 1, 'descartado'],
    ])
    expect(cs[0].porTipo).toEqual({ casos_en_zona: 1, criadero: 1, fumigacion_pendiente: 0 })
    expect(cs[0].poligono[0].map(r3)).toEqual([-76.535, 3.445])
  })

  it('caja que cubre todas las celdas', () => {
    expect(cajaCeldas(celdas([...rs]))!.map(r3)).toEqual([-76.535, 3.445, -76.185, 4.085])
    expect(cajaCeldas([])).toBeNull()
  })

  it('zonas por revisar: más recibidos primero y sin las que no tienen pendientes', () => {
    const z = zonasPorRevisar(celdas([
      ...rs,
      { celda_geo: '4.08,-76.19', estado: 'recibido', tipo: 'criadero', municipio: 'TULUÁ' },
      { celda_geo: '4.08,-76.19', estado: 'recibido', tipo: 'criadero', municipio: 'TULUÁ' },
    ]))
    expect(z.map((c) => [c.id, c.porEstado.recibido])).toEqual([['4.08,-76.19', 2], ['3.45,-76.53', 1]])
    expect(zonasPorRevisar(celdas([rs[0]]))).toEqual([])
  })
})
