import { describe, expect, it } from 'vitest'
import { enlaceComoLlegar, enlaceLlamar, enlaceOpenStreetMap, resumenEnvio, textoDistancia } from '../../components/enlaces'

describe('enlaces de centros', () => {
  it('Cómo llegar usa coordenadas si las hay y búsqueda por nombre si no', () => {
    expect(enlaceComoLlegar({ nombre: 'ESE Norte', lat: 3.45, lon: -76.5 }, 'Cali')).toContain('destination=3.45,-76.5')
    const sin = enlaceComoLlegar({ nombre: 'ESE Norte', direccion: 'Cra 1 # 2', lat: null, lon: null }, 'Cali')
    expect(sin).toContain('query=ESE%20Norte%2C%20Cra%201%20%23%202%2C%20Cali')
  })
  it('OpenStreetMap solo con coordenadas', () => {
    expect(enlaceOpenStreetMap({ nombre: 'x', lat: 1, lon: 2 })).toContain('mlat=1&mlon=2')
    expect(enlaceOpenStreetMap({ nombre: 'x', lat: null, lon: null })).toBeNull()
  })
  it('Llamar limpia el teléfono y rechaza vacíos', () => {
    expect(enlaceLlamar('(602) 555-1234')).toBe('tel:6025551234')
    expect(enlaceLlamar('+57 300 123 4567')).toBe('tel:+573001234567')
    expect(enlaceLlamar('')).toBeNull()
    expect(enlaceLlamar(null)).toBeNull()
    expect(enlaceLlamar('--')).toBeNull()
  })
  it('distancia en m o km', () => {
    expect(textoDistancia(0.35)).toBe('A 350 m de tu zona')
    expect(textoDistancia(2.46)).toBe('A 2.5 km de tu zona')
    expect(textoDistancia(null)).toBe('Distancia no disponible')
  })
})

describe('resumenEnvio', () => {
  it('muestra aceptados, rechazados y pendientes', () => {
    const r = resumenEnvio({ aceptados: 2, rechazados: 1, pendientes: 0 })
    expect(r.tipo).toBe('alerta')
    expect(r.texto).toContain('Aceptados: 2. Rechazados: 1. Pendientes: 0.')
  })
  it('error de red es alerta y conserva pendientes', () => {
    const r = resumenEnvio({ aceptados: 0, rechazados: 0, pendientes: 3, error_red: 'sin conexión' })
    expect(r.tipo).toBe('alerta')
    expect(r.texto).toContain('sin conexión')
    expect(r.texto).toContain('Pendientes: 3.')
  })
  it('sin nada por enviar y envío correcto son informativos', () => {
    expect(resumenEnvio({ aceptados: 0, rechazados: 0, pendientes: 0 }).texto).toMatch(/^No había nada/)
    expect(resumenEnvio({ aceptados: 4, rechazados: 0, pendientes: 0 }).tipo).toBe('info')
  })
})
