import { describe, expect, it } from 'vitest'
import { textoAvance } from '../../components/Flujo'

describe('texto de avance del cuestionario', () => {
  it('muestra "n de total" mientras faltan preguntas', () => {
    expect(textoAvance(0, 10, 10)).toBe('1 de 10')
    expect(textoAvance(2, 10, 10)).toBe('3 de 10')
  })

  it('no salta de "16 de 16" a "17 de 17": con una pregunta condicional pendiente dice "Casi terminamos"', () => {
    expect(textoAvance(15, 16, 17)).toBe('Casi terminamos')
    expect(textoAvance(16, 17, 17)).toBe('Última pregunta')
  })

  it('la última pregunta sin condicionales pendientes dice "Última pregunta"', () => {
    expect(textoAvance(9, 10, 10)).toBe('Última pregunta')
  })
})
