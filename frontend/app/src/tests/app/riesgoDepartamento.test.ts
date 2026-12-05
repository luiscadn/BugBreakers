import { describe, expect, it } from 'vitest'
import { deCadaDiez, normalizarRiesgoDepartamento } from '../../api/normalizarRiesgo'

const RESPUESTA = {
  nivel: 'municipio', anio: 2026, semana: 48, fecha_dato: '2026-12-01', version_modelo: '1.0.0', simulado: true,
  valores: [
    { cod: '76001', nombre: 'CALI', probabilidad: 0.82, nivel_riesgo: 'alto', casos_4s: 120, incidencia_100k: 4.2 },
    { cod: '5001', nombre: 'MEDELLÍN', probabilidad: 0.4, nivel_riesgo: 'medio', casos_4s: null, incidencia_100k: null },
    { cod: '76111', nombre: 'BUGA', probabilidad: 1.4, nivel_riesgo: 'raro' },
    { nombre: 'SIN CÓDIGO', probabilidad: 0.1, nivel_riesgo: 'bajo' },
    'basura',
  ],
}

describe('normalizarRiesgoDepartamento', () => {
  it('indexa por código DIVIPOLA de 5 dígitos y conserva metadatos', () => {
    const r = normalizarRiesgoDepartamento(RESPUESTA)
    expect(r.simulado).toBe(true)
    expect(r.fechaDato).toBe('2026-12-01')
    expect(r.porCod['76001']).toMatchObject({ nivel: 'alto', probabilidad: 0.82, casos4s: 120 })
    // Riesgo comparado: el nivel sale de la probabilidad (0,4 queda en el tercio de abajo), no del nivel del servidor.
    expect(r.porCod['05001'].nivel).toBe('bajo')
    expect(r.porCod['05001'].casos4s).toBeNull()
  })

  it('descarta filas con nivel inválido, sin código o que no son objetos', () => {
    const r = normalizarRiesgoDepartamento(RESPUESTA)
    expect(Object.keys(r.porCod).sort()).toEqual(['05001', '76001'])
  })

  it('simulado solo es true si viene exactamente true', () => {
    expect(normalizarRiesgoDepartamento({ valores: [], simulado: 'true' }).simulado).toBe(false)
    expect(normalizarRiesgoDepartamento({ valores: [] }).fechaDato).toBeNull()
  })

  it('rechaza respuestas sin lista de valores', () => {
    expect(() => normalizarRiesgoDepartamento({ valores: 3 })).toThrow()
    expect(() => normalizarRiesgoDepartamento(null)).toThrow()
  })

  it('deCadaDiez redondea y acota', () => {
    expect(deCadaDiez(0.82)).toBe(8)
    expect(deCadaDiez(0.04)).toBe(0)
    expect(deCadaDiez(1.7)).toBe(10)
  })
  it('con el modelo conectado (4.x) respeta el nivel del servidor, sin riesgo comparado', () => {
    const r = normalizarRiesgoDepartamento({
      nivel: 'municipio', anio: 2024, semana: 48, version_modelo: '4.2.0',
      valores: [{ cod: '76001', nombre: 'CALI', probabilidad: 0.57, nivel_riesgo: 'alto' }],
    })
    expect(r.porCod['76001'].nivel).toBe('alto')
    expect(r.semana).toBe(48)
    expect(r.anio).toBe(2024)
  })
})
