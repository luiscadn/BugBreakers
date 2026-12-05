import { describe, expect, it } from 'vitest'
import {
  activo, chequeoDeHoy, convieneSeguimiento, diaDeEnfermedad, fase, iniciarSeguimiento, mensajeFase, registrarChequeo,
} from '../../logic/seguimiento'
import type { ResultadoSintomas } from '../../logic'
import { sintomasBase } from './ayuda'

const HOY = new Date(2026, 11, 5, 9, 30)
const enDias = (n: number) => new Date(2026, 11, 5 + n, 20, 0)

describe('día de enfermedad', () => {
  it('"empezaron hace 2 días" → hoy es el día 3', () => {
    const s = iniciarSeguimiento({ ...sintomasBase(), dias_enfermedad: 2 }, HOY)
    expect(s.inicio).toBe('2026-12-03')
    expect(diaDeEnfermedad(s, HOY)).toBe(3)
    expect(diaDeEnfermedad(s, enDias(4))).toBe(7)
  })

  it('"empezaron hoy" → día 1; "no sé" → cuenta desde hoy y queda marcado como aproximado', () => {
    expect(diaDeEnfermedad(iniciarSeguimiento({ ...sintomasBase(), dias_enfermedad: 0 }, HOY), HOY)).toBe(1)
    const ns = iniciarSeguimiento({ ...sintomasBase(), dias_enfermedad: null }, HOY)
    expect(diaDeEnfermedad(ns, HOY)).toBe(1)
    expect(ns.inicio_aproximado).toBe(true)
  })

  it('cuenta días de calendario aunque cambie el mes', () => {
    const s = iniciarSeguimiento({ ...sintomasBase(), dias_enfermedad: 6 }, new Date(2027, 0, 2, 8))
    expect(s.inicio).toBe('2026-12-27')
  })
})

describe('fases (OPS)', () => {
  it.each([[1, 'febril'], [2, 'febril'], [3, 'critica'], [7, 'critica'], [8, 'recuperacion'], [14, 'recuperacion'], [15, 'terminado']] as const)(
    'día %i → %s', (d, f) => expect(fase(d)).toBe(f),
  )

  it('en la fase crítica el mensaje lo dice', () => {
    expect(mensajeFase(4).titulo).toBe('Hoy es tu día 4, el de más cuidado')
  })

  it('termina después del día 14 o si se cierra', () => {
    const s = iniciarSeguimiento({ ...sintomasBase(), dias_enfermedad: 0 }, HOY)
    expect(activo(s, enDias(13))).toBe(true)
    expect(activo(s, enDias(14))).toBe(false)
    expect(activo({ ...s, cerrado: true }, HOY)).toBe(false)
  })
})

describe('chequeo diario', () => {
  it('registra el de hoy y uno con signos no se borra con un "no" posterior el mismo día', () => {
    let s = iniciarSeguimiento({ ...sintomasBase(), dias_enfermedad: 3 }, HOY)
    expect(chequeoDeHoy(s, HOY)).toBeNull()
    s = registrarChequeo(s, true, HOY)
    s = registrarChequeo(s, false, HOY)
    expect(chequeoDeHoy(s, HOY)).toEqual({ dia: 4, fecha: '2026-12-05', con_signos: true })
    s = registrarChequeo(s, false, enDias(1))
    expect(s.chequeos.map((c) => c.dia)).toEqual([4, 5])
  })
})

describe('cuándo conviene acompañar', () => {
  const res = (nivel: ResultadoSintomas['nivel']) => ({ nivel }) as ResultadoSintomas
  it('no en urgencias (va al hospital) ni sin fiebre; sí con fiebre o si no sabe', () => {
    expect(convieneSeguimiento(sintomasBase(), res('urgencias'))).toBe(false)
    expect(convieneSeguimiento({ ...sintomasBase(), sintomas: { ...sintomasBase().sintomas, fiebre: 'no' } }, res('consulta_vigila'))).toBe(false)
    expect(convieneSeguimiento(sintomasBase(), res('consulta_hoy'))).toBe(true)
    expect(convieneSeguimiento({ ...sintomasBase(), sintomas: { ...sintomasBase().sintomas, fiebre: 'no_se' } }, res('consulta_vigila'))).toBe(true)
  })
})
