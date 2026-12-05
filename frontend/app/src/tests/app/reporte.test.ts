import { describe, expect, it } from 'vitest'
import { clasificarReporte } from '../../components/clasificarReporte'

describe('reporte escrito libremente: tipo propuesto', () => {
  it.each([
    ['Hay unas llantas con agua en el lote de la esquina', 'criadero'],
    ['El tanque de la escuela está destapado', 'criadero'],
    ['Varios vecinos con fiebre en la cuadra', 'casos_en_zona'],
    ['A mi vecina le confirmaron dengue en el hospital', 'casos_en_zona'],
    ['Hace meses no fumigan y hay muchos zancudos', 'fumigacion_pendiente'],
  ] as const)('"%s" → %s', (texto, tipo) => {
    expect(clasificarReporte(texto)).toBe(tipo)
  })

  it('sin pistas no adivina (se le pregunta a la persona)', () => {
    expect(clasificarReporte('Pasó algo raro en el barrio')).toBeNull()
  })
})
