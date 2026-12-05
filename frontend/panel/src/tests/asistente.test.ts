import { describe, expect, it } from 'vitest'
import { buscarMunicipio, responderPanel, type DatosPanel } from '../features/asistente/logica'
import type { Municipio } from '../features/ranking-mapa/logica'

const mun = (cod: string, nombre: string, prob: number | null, casos: number, departamento = 'VALLE DEL CAUCA'): Municipio => ({
  cod, cod_dpto: cod.slice(0, 2), nombre, departamento, lat: 4, lon: -75,
  contexto: { poblacion: null, pct_urbano: null, altitud_m: null, irca: null },
  observado: { casos_4s: 10, incidencia_4s: null, semanas_sobre_canal_4s: 2, casos_anio: casos, anios_con_brote_5: 3 },
  modelo: { nivel: prob == null ? 'sin_datos' : prob >= 0.54 ? 'alto' : prob >= 0.31 ? 'medio' : 'bajo', probabilidad: prob },
  comunidad: { senales_7d: null },
})

const MUNICIPIOS = [
  mun('76001', 'SANTIAGO DE CALI', 0.56, 20000),
  mun('76834', 'TULUÁ', 0.15, 3000),
  mun('68001', 'BUCARAMANGA', 0.97, 9000, 'SANTANDER'),
  mun('15814', 'TOCA', null, 2, 'BOYACÁ'),
]
const modelo = { version: '4.2.0', anio: 2024, semana: 48, conectado: true,
  metricas: { F1: 0.8682, 'precisión': 0.8468, recall: 0.8908, 'falsas alarmas (%)': 29.1 } }
const admin: DatosPanel = { municipios: MUNICIPIOS, propios: null, modelo, porRevisar: 156 }
const entidad: DatosPanel = { ...admin, propios: new Set(['76001', '76834']) }
const todo = (m: { textos: string[] }) => m.textos.join(' ')

describe('asistente del panel', () => {
  it('un signo de alarma va primero a urgencias, aunque nombre un municipio', () => {
    const r = responderPanel('mi hijo en Tuluá vomita sangre y tiene dolor de barriga muy fuerte', admin)
    expect(r.urgente).toBe(true)
    expect(r.fuente).toBe('zancu')
  })

  it('nunca diagnostica', () => {
    const r = responderPanel('¿tengo dengue?', admin)
    expect(r.fuente).toBe('zancu')
    expect(todo(r)).toContain('No puedo saber si tienes dengue')
  })

  it('da la ficha de un municipio por su nombre, sin tildes ni mayúsculas', () => {
    const r = responderPanel('como esta tulua', admin)
    expect(todo(r)).toContain('Tuluá')
    expect(todo(r)).toContain('15 %')
    expect(r.enlaces[0].a).toBe('/municipio/76834')
  })

  it('una entidad no ve la ficha de un municipio ajeno', () => {
    expect(todo(responderPanel('¿Cómo está Bucaramanga?', entidad))).toContain('no está entre tus municipios')
  })

  it('ordena la prioridad por probabilidad y respeta el ámbito de la entidad', () => {
    const pais = todo(responderPanel('¿Dónde intervengo primero?', admin))
    expect(pais.indexOf('Bucaramanga')).toBeLessThan(pais.indexOf('Santiago de Cali'))
    const mia = todo(responderPanel('¿Dónde intervengo primero?', entidad))
    expect(mia).not.toContain('Bucaramanga')
    expect(mia.indexOf('Santiago de Cali')).toBeLessThan(mia.indexOf('Tuluá'))
  })

  it('«¿dónde te crías?» es de Zancu, no de prioridad', () => {
    const r = responderPanel('¿Dónde te crías?', admin)
    expect(r.fuente).toBe('zancu')
    expect(r.enlaces.every((e) => !e.a.startsWith('/sintomas'))).toBe(true) // sin pantallas de la app
  })

  it('el modelo: versión, comparación con el canal endémico y dónde falla', () => {
    const t = todo(responderPanel('¿qué tan confiable es el modelo?', admin))
    expect(t).toContain('4.2.0')
    expect(t).toContain('Le gana al canal endémico')
    expect(t).toContain('29 %')
  })

  it('reportes por revisar', () => {
    expect(todo(responderPanel('reportes pendientes', admin))).toContain('156')
  })

  it('un nombre corto que es palabra común solo cuenta con mayúscula', () => {
    expect(buscarMunicipio('me toca revisar los reportes', MUNICIPIOS)).toBeUndefined()
    expect(buscarMunicipio('¿Cómo está Toca?', MUNICIPIOS)?.cod).toBe('15814')
  })
})
