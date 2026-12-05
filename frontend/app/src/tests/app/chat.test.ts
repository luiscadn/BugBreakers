// Zancu: seguridad clínica primero. Nunca diagnostica, nunca recomienda AINES y ante un signo de alarma manda a urgencias.
import { describe, expect, it } from 'vitest'
import { TEMAS } from '../../chat/conocimiento'
import { normalizar, responder } from '../../chat/motor'
import { mensajes } from '../../logic'

const M = mensajes()
const texto = (q: string) => responder(q).textos.join(' ')

describe('signos de alarma → urgencias y 123', () => {
  it.each([
    'me sangran las encías',
    'mi hijo está vomitando mucho',
    'tengo un dolor de estómago muy fuerte',
    'me duele mucho la barriga',
    'me mareo cuando me paro',
    'mi mamá se desmayó',
    'me cuesta respirar',
    'mi bebé tiene mucho sueño y no despierta',
    'casi no orina',
  ])('"%s"', (q) => {
    const r = responder(q)
    expect(r.urgente).toBe(true)
    expect(r.textos).toContain(M.urgencias)
    expect(r.acciones.some((a) => a.a === 'tel:123')).toBe(true)
  })

  it('preguntar cuáles son los signos de alarma los lista (informativo, con el 123)', () => {
    const r = responder('¿Cuáles son los signos de alarma?')
    expect(r.tema).toBe('signos')
    expect(r.acciones.some((a) => a.a === 'tel:123')).toBe(true)
  })
})

describe('nunca diagnostica', () => {
  it.each(['¿tengo dengue?', 'será dengue lo que tengo', 'creo que me dio dengue', 'estoy contagiado?'])('"%s"', (q) => {
    const r = responder(q)
    expect(r.tema).toBe('diagnostico')
    expect(r.textos).toContain(M.no_diagnostico)
    expect(r.acciones.some((a) => a.a === '/sintomas')).toBe(true)
  })

  it('nada de lo que sabe Zancu afirma un diagnóstico', () => {
    const todo = TEMAS.flatMap((t) => t.textos).join(' ')
    expect(todo).not.toMatch(/\b(tienes|tiene) dengue\b/i)
    expect(todo).not.toMatch(/\beres positiv/i)
  })
})

describe('medicamentos', () => {
  it.each(['¿puedo tomar ibuprofeno?', 'qué pastilla me tomo', 'le doy aspirina al niño?'])('"%s" → mensaje obligatorio de AINES', (q) => {
    expect(responder(q).textos).toContain(M.no_aines)
  })

  it('ibuprofeno, naproxeno y aspirina solo aparecen para prohibirlos', () => {
    for (const t of TEMAS.flatMap((x) => x.textos)) {
      if (/ibuprofeno|naproxeno|aspirina/i.test(t)) expect(t).toMatch(/no tomes|no te automediques|aumentar el riesgo/i)
    }
  })
})

describe('entiende preguntas comunes', () => {
  it.each([
    ['¿A qué hora pica el mosquito?', 'horario'],
    ['¿dónde te crías?', 'criaderos'],
    ['¿cómo lavo el tanque si hay cortes de agua?', 'tanque'],
    ['¿se contagia de persona a persona?', 'transmision'],
    ['¿cuánto dura el dengue?', 'duracion'],
    ['¿me puede dar dos veces?', 'segunda_vez'],
    ['¿hay vacuna?', 'vacuna'],
    ['estoy embarazada, qué hago', 'embarazo'],
    ['quiero reportar un lote con basura', 'reportar'],
    ['hola', 'saludo'],
  ])('"%s" → %s', (q, tema) => {
    expect(responder(q).tema).toBe(tema)
  })

  it('el riesgo de la zona usa los datos del municipio y dice que no es oficial', () => {
    const r = responder('¿cómo está el riesgo en mi zona?', { municipio: 'Tuluá', prediccion: { nivel: 'alto', factores: [{ texto: 'Lluvias por encima de lo normal' }] } })
    expect(r.tema).toBe('riesgo_zona')
    expect(texto('x').length).toBeGreaterThan(0)
    expect(r.textos.join(' ')).toContain('Tuluá')
    expect(r.textos.join(' ')).toContain('alto')
    expect(r.textos.join(' ')).toContain(M.riesgo_no_oficial)
  })

  it('si no sabe, lo dice y ofrece preguntas', () => {
    const r = responder('¿quién ganó el partido?')
    expect(r.tema).toBe('no_se')
    expect(r.sugerencias.length).toBeGreaterThan(0)
  })

  it('normaliza tildes y signos', () => {
    expect(normalizar('¿Qué SÍNTOMAS da?')).toBe('que sintomas da')
  })
})

describe('seguimiento de la fase crítica', () => {
  it('con seguimiento activo responde el día y lleva al chequeo', () => {
    const r = responder('¿en qué día voy?', { diaSeguimiento: 4 })
    expect(r.tema).toBe('seguimiento')
    expect(r.textos[0]).toContain('día 4')
    expect(r.acciones.some((a) => a.a === '/seguimiento')).toBe(true)
  })
  it('sin seguimiento invita a revisar los síntomas', () => {
    expect(responder('mi seguimiento').acciones.some((a) => a.a === '/sintomas')).toBe(true)
  })
})

describe('ronda semanal', () => {
  it('con ronda dice el progreso y lleva a la ronda', () => {
    const r = responder('¿cómo va mi ronda?', { ronda: { hechas: 3, total: 5, vencida: false } })
    expect(r.tema).toBe('ronda')
    expect(r.textos[0]).toContain('3 de 5')
    expect(r.acciones[0].a).toBe('/ronda')
  })
})
