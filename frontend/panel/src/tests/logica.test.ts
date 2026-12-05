import { describe, expect, it } from 'vitest'
import {
  csvMunicipios,
  escalaPercentil,
  indicadores,
  nivelPorTerciles,
  pintor,
  rampa,
  ranking,
  terciles,
  textoIrca,
  type Municipio,
} from '../features/ranking-mapa/logica'

const mun = (cod: string, extra: Partial<Municipio> = {}): Municipio => ({
  cod, cod_dpto: cod.slice(0, 2), nombre: `M${cod}`, departamento: 'D', lat: 4, lon: -75,
  nivel: 'sin_datos', probabilidad: null, casos_4s: null, incidencia_4s: null, casos_anio: null,
  poblacion: null, pct_urbano: null, altitud_m: null, irca: null, anios_con_brote_5: null, senales_7d: null,
  ...extra,
})

describe('colores', () => {
  it('la rampa va del primer al último color y no se sale', () => {
    expect(rampa(0)).toEqual([226, 241, 236])
    expect(rampa(1)).toEqual([2, 72, 75])
    expect(rampa(5)).toEqual(rampa(1))
    expect(rampa(Number.NaN)).toEqual(rampa(0))
  })

  it('la escala por percentil reparte valores muy desiguales', () => {
    const t = escalaPercentil([1, 2, 3, 1000])
    expect(t(1)).toBe(0)
    expect(t(1000)).toBe(1)
    expect(t(3)).toBeCloseTo(2 / 3)
    expect(t(0)).toBe(0)
    expect(t(undefined)).toBeUndefined()
  })
})

describe('terciles y niveles', () => {
  it('ignora ceros y corta en tercios', () => {
    expect(terciles([0, 0, 1, 2, 3, 4, 5, 6])).toEqual([3, 5])
    expect(terciles([])).toEqual([0, 0])
  })

  it('sin dato es sin_datos, nunca bajo', () => {
    expect(nivelPorTerciles(undefined, [1, 2])).toBe('sin_datos')
    expect(nivelPorTerciles(0.5, [1, 2])).toBe('bajo')
    expect(nivelPorTerciles(2, [1, 2])).toBe('alto')
  })

  it('riesgo comparado reparte aunque todos estén en alto según el modelo', () => {
    const ms = [0.3, 0.5, 0.7, 0.9, 0.95, 0.99].map((p, i) => mun(`7600${i}`, { nivel: 'alto', probabilidad: p }))
    const p = pintor('comparado', ms)
    expect(ms.map(p.nivel)).toEqual(['bajo', 'bajo', 'medio', 'medio', 'alto', 'alto'])
    expect(pintor('riesgo', ms).nivel(ms[0])).toBe('alto')
  })
})

describe('ranking, indicadores y descarga', () => {
  const ms = [
    mun('76001', { nivel: 'alto', probabilidad: 0.6, casos_anio: 900, casos_4s: 20, poblacion: 2_000_000, senales_7d: 7 }),
    mun('76834', { nivel: 'alto', probabilidad: 0.7, casos_anio: 300, casos_4s: 9, poblacion: 200_000, senales_7d: null }),
    mun('76100', { nivel: 'bajo', probabilidad: 0.1, casos_anio: 0, poblacion: 10_000, irca: 40.5 }),
  ]

  it('ordena por el modo y deja fuera los municipios sin dato', () => {
    expect(ranking(ms, 'riesgo').map((m) => m.cod)).toEqual(['76834', '76001', '76100'])
    expect(ranking(ms, 'casos_4s').map((m) => m.cod)).toEqual(['76001', '76834'])
  })

  it('suma indicadores sin contar las señales ocultas', () => {
    const k = indicadores(ms, { '76001': 40, '76834': 5 }, { '76834': {} })
    expect(k).toEqual({ municipios: 3, enAlto: 2, poblacionEnAlto: 2_200_000, casosAnio: 1200, casos4s: 29,
      conInundacion: 1, centros: 45, senales: 7 })
  })

  it('CSV con punto y coma, coma decimal y BOM', () => {
    const lineas = csvMunicipios(ms, 'riesgo').split('\r\n')
    expect(lineas[0].startsWith('﻿cod;nombre;departamento;nivel;probabilidad')).toBe(true)
    expect(lineas[1].startsWith('76834;M76834;D;alto;0,7;')).toBe(true)
    expect(lineas[3]).toContain(';40,5;')
  })

  it('IRCA en palabras', () => {
    expect(textoIrca(3.3)).toBe('sin riesgo')
    expect(textoIrca(40.5)).toBe('riesgo alto')
    expect(textoIrca(null)).toBe('sin dato')
  })
})
