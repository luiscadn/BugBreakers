import { describe, expect, it } from 'vitest'
import {
  MODOS,
  VISTAS,
  csvMunicipios,
  esPropio,
  escalaPercentil,
  fiabilidad,
  indicadores,
  municipiosPropios,
  nivelPorTerciles,
  pintor,
  rampa,
  ranking,
  terciles,
  textoIrca,
  valorDe,
  type Municipio,
} from '../features/ranking-mapa/logica'

type Parcial = {
  observado?: Partial<Municipio['observado']>
  modelo?: Partial<Municipio['modelo']>
  contexto?: Partial<Municipio['contexto']>
  senales?: number | null
}

const mun = (cod: string, p: Parcial = {}): Municipio => ({
  cod, cod_dpto: cod.slice(0, 2), nombre: `M${cod}`, departamento: 'D', lat: 4, lon: -75,
  contexto: { poblacion: null, pct_urbano: null, altitud_m: null, irca: null, ...p.contexto },
  observado: { casos_4s: null, incidencia_4s: null, semanas_sobre_canal_4s: null, casos_anio: null,
    anios_con_brote_5: null, ...p.observado },
  modelo: { nivel: 'sin_datos', probabilidad: null, ...p.modelo },
  comunidad: { senales_7d: p.senales ?? null },
})

describe('dos versiones del mapa sin mezclar', () => {
  it('cada modo pertenece a una sola vista', () => {
    const todos = [...VISTAS.real.modos, ...VISTAS.modelo.modos]
    expect(new Set(todos).size).toBe(todos.length)
    for (const v of ['real', 'modelo'] as const) for (const m of VISTAS[v].modos) expect(MODOS[m].vista).toBe(v)
  })

  it('los modos reales nunca leen la predicción y los del modelo nunca leen casos', () => {
    const x = mun('76001', { observado: { casos_anio: 900 }, modelo: { nivel: 'alto', probabilidad: 0.6 } })
    expect(valorDe(x, 'casos_anio')).toBe(900)
    expect(valorDe(x, 'riesgo')).toBe(0.6)
    const soloModelo = mun('76002', { modelo: { nivel: 'alto', probabilidad: 0.9 } })
    for (const m of VISTAS.real.modos) expect(valorDe(soloModelo, m)).toBeUndefined()
    const soloReal = mun('76003', { observado: { casos_anio: 5, casos_4s: 1 } })
    for (const m of VISTAS.modelo.modos) expect(valorDe(soloReal, m)).toBeUndefined()
  })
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

  it('semanas sobre el canal usan escala fija de 0 a 4', () => {
    const p = pintor('semanas_sobre_canal_4s', [])
    expect(p.color(mun('1', { observado: { semanas_sobre_canal_4s: 4 } }))).toEqual(rampa(1))
    expect(p.color(mun('2', { observado: { semanas_sobre_canal_4s: 0 } }))).toEqual(rampa(0))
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
    const ms = [0.3, 0.5, 0.7, 0.9, 0.95, 0.99].map((p, i) => mun(`7600${i}`, { modelo: { nivel: 'alto', probabilidad: p } }))
    expect(ms.map(pintor('comparado', ms).nivel)).toEqual(['bajo', 'bajo', 'medio', 'medio', 'alto', 'alto'])
    expect(pintor('riesgo', ms).nivel(ms[0])).toBe('alto')
  })
})

describe('ranking, indicadores, fiabilidad y descarga', () => {
  const ms = [
    mun('76001', { modelo: { nivel: 'alto', probabilidad: 0.6 }, observado: { casos_anio: 900, casos_4s: 20, semanas_sobre_canal_4s: 2 },
      contexto: { poblacion: 2_000_000 }, senales: 7 }),
    mun('76834', { modelo: { nivel: 'alto', probabilidad: 0.7 }, observado: { casos_anio: 300, casos_4s: 9, semanas_sobre_canal_4s: 0 },
      contexto: { poblacion: 200_000 } }),
    mun('76100', { modelo: { nivel: 'medio', probabilidad: 0.1 }, observado: { casos_anio: 0 },
      contexto: { poblacion: 10_000, irca: 40.5 } }),
  ]

  it('ordena por el modo y deja fuera los municipios sin dato', () => {
    expect(ranking(ms, 'riesgo').map((m) => m.cod)).toEqual(['76834', '76001', '76100'])
    expect(ranking(ms, 'casos_4s').map((m) => m.cod)).toEqual(['76001', '76834'])
  })

  it('indicadores separados por vista; las señales ocultas no suman', () => {
    expect(indicadores(ms, { '76001': 40, '76834': 5 }, { '76834': {} })).toEqual({
      municipios: 3,
      real: { casosAnio: 1200, casos4s: 29, sobreCanal: 1, conInundacion: 1, centros: 45 },
      modelo: { enAlto: 2, enMedio: 1, poblacionEnAlto: 2_200_000, pctAlto: 66, conPrediccion: 3 },
      senales: 7,
    })
  })

  it('el Modelo A 1.0.0 no es fiable con sus métricas de prueba; uno que cumple las metas sí', () => {
    const actual = fiabilidad({ recall: 0.9551, 'precisión': 0.6646, F1: 0.7838, 'PR-AUC': 0.6765, 'ROC-AUC': 0.5602, Brier: 0.2974 })
    expect(actual.fiable).toBe(false)
    expect(actual.motivos).toHaveLength(5)
    expect(fiabilidad({ recall: 0.85, 'precisión': 0.85, F1: 0.85, 'PR-AUC': 0.9, 'ROC-AUC': 0.85, Brier: 0.15 }).fiable).toBe(true)
    expect(fiabilidad({}).fiable).toBe(false)
  })

  it('CSV con prefijos por bloque, punto y coma, coma decimal y BOM', () => {
    const lineas = csvMunicipios(ms, 'riesgo').split('\r\n')
    expect(lineas[0]).toBe('﻿cod;nombre;departamento;real_casos_anio;real_casos_4s;real_incidencia_4s;' +
      'real_semanas_sobre_canal_4s;real_anios_con_brote_5;modelo_nivel;modelo_probabilidad;poblacion;pct_urbano;' +
      'altitud_m;irca;senales_app_7d')
    expect(lineas[1].startsWith('76834;M76834;D;300;9;;0;;alto;0,7;')).toBe(true)
    expect(lineas[3]).toContain(';40,5;')
  })

  it('IRCA en palabras', () => {
    expect(textoIrca(3.3)).toBe('sin riesgo')
    expect(textoIrca(40.5)).toBe('riesgo alto')
    expect(textoIrca(null)).toBe('sin dato')
  })
})

describe('mapa según el rol', () => {
  it('una entidad ve a detalle solo sus municipios; el administrador y la entidad sin lista ven todo', () => {
    const entidad = municipiosPropios({ rol: 'entidad', municipios: ['76834'] })
    expect(esPropio('76834', entidad)).toBe(true)
    expect(esPropio('76001', entidad)).toBe(false)
    expect(municipiosPropios({ rol: 'admin', municipios: ['76834'] })).toBeNull()
    expect(municipiosPropios({ rol: 'entidad', municipios: [] })).toBeNull()
    expect(municipiosPropios(null)).toBeNull()
    expect(esPropio('76001', null)).toBe(true)
  })

  it('lo ajeno no entra en el ranking, los indicadores ni el CSV', () => {
    const propios = municipiosPropios({ rol: 'entidad', municipios: ['76834'] })
    const todos = [mun('76001', { observado: { casos_anio: 900 } }), mun('76834', { observado: { casos_anio: 9 } })]
    const mios = todos.filter((x) => esPropio(x.cod, propios))
    expect(ranking(mios, 'casos_anio').map((x) => x.cod)).toEqual(['76834'])
    expect(indicadores(mios, {}, {}).real.casosAnio).toBe(9)
    expect(csvMunicipios(mios, 'casos_anio')).not.toContain('76001')
  })
})
