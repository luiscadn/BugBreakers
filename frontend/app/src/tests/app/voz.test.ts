import { beforeAll, describe, expect, it } from 'vitest'
import { aRespuestasLugar } from '../../components/cuestionarios'
import { armarLectura, elegirVoz } from '../../components/Voz'
import { evaluarLugar, preguntasSignosAlarma, preguntasSintomas } from '../../logic'
import { Ilustracion } from '../../components/Ilustraciones'
import { isValidElement } from 'react'
import { paqueteDemo, usarModelosDelDisco } from '../logic/ayuda'

beforeAll(() => usarModelosDelDisco())

describe('voz: elige la mejor voz en español', () => {
  const v = (lang: string, localService = true) => ({ lang, localService })

  it('prefiere español de Colombia', () => {
    expect(elegirVoz([v('en-US'), v('es-ES'), v('es-CO'), v('es-MX')])).toBe(2)
  })

  it('sin Colombia, usa Latinoamérica antes que España', () => {
    expect(elegirVoz([v('es-ES'), v('es-US')])).toBe(1)
  })

  it('prefiere una voz instalada en el teléfono (funciona sin internet)', () => {
    expect(elegirVoz([v('es-CO', false), v('es-CO', true)])).toBe(1)
  })

  it('prefiere la voz natural (neuronal) de Colombia sobre la básica', () => {
    const voces = [{ lang: 'es-CO', localService: true, name: 'Español básico' }, { lang: 'es-CO', localService: false, name: 'Microsoft Salome Online (Natural) - Spanish (Colombia)' }]
    expect(elegirVoz(voces, true)).toBe(1)
  })

  it('sin internet usa solo voces instaladas en el teléfono', () => {
    const voces = [{ lang: 'es-CO', localService: false, name: 'Salome Online (Natural)' }, { lang: 'es-US', localService: true, name: 'Google español' }]
    expect(elegirVoz(voces, false)).toBe(1)
  })

  it('sin voces en español devuelve -1 (el navegador usa la de es-CO por defecto)', () => {
    expect(elegirVoz([v('en-US'), v('fr-FR')])).toBe(-1)
  })
})

describe('voz: arma el texto que se lee', () => {
  it('une las partes con punto, conserva las preguntas y omite vacías', () => {
    expect(armarLectura(['¿Guardas agua en tanques?', null, '', 'Opciones: Sí, No', false])).toBe('¿Guardas agua en tanques? Opciones: Sí, No.')
  })

  it('no duplica el punto final', () => {
    expect(armarLectura(['Riesgo alto.', 'Llama al 123.'])).toBe('Riesgo alto. Llama al 123.')
  })
})

describe('selección con imágenes en Mi zona', () => {
  const IDS = ['agua_almacenada', 'llantas', 'recipientes', 'basura', 'vegetacion', 'cortes_agua'] as const

  it('lo tocado es "sí" y lo demás "no"', () => {
    const r = aRespuestasLugar({ zona: 'urbana', agua_almacenada: 'si', llantas: 'si', recipientes: 'no', basura: 'no', vegetacion: 'no', cortes_agua: 'no' }, '76834')
    expect(r.agua_almacenada).toBe('si')
    expect(r.llantas).toBe('si')
    expect(r.basura).toBe('no')
  })

  it('"No estoy seguro" nunca da menos riesgo que "Ninguno de estos"', async () => {
    const base = { zona: 'urbana', lluvia_2s: 'normal', calor: 'igual', casos_cerca: 'no' }
    const ninguno = aRespuestasLugar({ ...base, ...Object.fromEntries(IDS.map((k) => [k, 'no'])) }, '76834')
    const noSe = aRespuestasLugar({ ...base, ...Object.fromEntries(IDS.map((k) => [k, 'no_se'])) }, '76834')
    const orden = { bajo: 0, medio: 1, alto: 2 }
    const fecha = new Date(2026, 11, 4)
    const a = await evaluarLugar(ninguno, paqueteDemo(), fecha)
    const b = await evaluarLugar(noSe, paqueteDemo(), fecha)
    expect(orden[b.nivel]).toBeGreaterThanOrEqual(orden[a.nivel])
  })
})

describe('pictogramas', () => {
  it('cada síntoma y cada signo de alarma del catálogo tiene su pictograma', () => {
    for (const id of [...preguntasSintomas().map((x) => x.id), ...preguntasSignosAlarma().map((x) => x.id)]) {
      const el = Ilustracion({ nombre: id as never })
      expect(isValidElement(el), id).toBe(true)
      expect((el.props as { children: unknown }).children, `falta el pictograma de "${id}"`).toBeTruthy()
    }
  })
})
