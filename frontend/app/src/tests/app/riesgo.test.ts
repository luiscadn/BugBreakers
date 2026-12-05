import { describe, expect, it } from 'vitest'
import { estadoEnvio, textoEnvio } from '../../components/estadoEnvio'
import { infoNivel } from '../../components/riesgo'

describe('riesgo: nivel → palabra, símbolo y anillos', () => {
  it('bajo, moderado y alto usan 1, 2 y 3 anillos con símbolos distintos', () => {
    expect(infoNivel('bajo')).toMatchObject({ etiqueta: 'Riesgo bajo', simbolo: '●', anillos: 1 })
    expect(infoNivel('medio')).toMatchObject({ etiqueta: 'Riesgo moderado', simbolo: '▲', anillos: 2 })
    expect(infoNivel('alto')).toMatchObject({ etiqueta: 'Riesgo alto', simbolo: '■', anillos: 3 })
  })
  it('sin datos: anillos punteados (0 encendidos) y signo de pregunta', () => {
    expect(infoNivel('sin_datos')).toMatchObject({ simbolo: '?', anillos: 0 })
  })
  it('el texto para lector de pantalla incluye el nivel y los anillos', () => {
    expect(infoNivel('alto').aria).toBe('Riesgo alto: 3 de 3 anillos')
  })
})

describe('estadoEnvio: píldora de la barra superior', () => {
  const base = { enLinea: true, pendientes: 0, enviando: false, errorEnvio: false }
  it('al día cuando hay internet y nada pendiente', () => {
    expect(textoEnvio(estadoEnvio(base), 0)).toBe('Al día')
  })
  it('cuenta los pendientes', () => {
    const e = estadoEnvio({ ...base, pendientes: 3 })
    expect(e).toBe('pendientes')
    expect(textoEnvio(e, 3)).toBe('3 por enviar')
  })
  it('enviando y error solo aplican con pendientes', () => {
    expect(estadoEnvio({ ...base, pendientes: 2, enviando: true })).toBe('enviando')
    expect(estadoEnvio({ ...base, pendientes: 2, errorEnvio: true })).toBe('error')
    expect(estadoEnvio({ ...base, errorEnvio: true })).toBe('al_dia')
  })
  it('sin internet manda sobre los demás', () => {
    expect(estadoEnvio({ ...base, enLinea: false, pendientes: 2, enviando: true })).toBe('sin_internet')
  })
})
