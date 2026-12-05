import { beforeAll, describe, expect, it } from 'vitest'
import { aRespuestasLugar, aRespuestasSintomas, preguntarEmbarazo, respuesta3 } from '../../components/cuestionarios'
import { clasificarMensajes, contador, pareceDatoPersonal } from '../../components/mensajes'
import * as mock from '../../logic'
import { usarModelosDelDisco } from '../logic/ayuda'

// La lógica real (Isabella) corre los ONNX: en Vitest se leen de public/modelos.
beforeAll(() => usarModelosDelDisco())
import { aPaqueteLogica } from '../../components/paquete'

const ALARMA = mock.preguntasSignosAlarma().map((a) => a.id)
const SINTOMAS = mock.preguntasSintomas().map((s) => s.id)

describe('logic/index.ts expone la API que usa services.ts', () => {
  it('exporta los mismos nombres que usa services.ts', () => {
    const esperados = [
      'evaluarSintomas', 'rangoEdad', 'VERSION_REGLAS', 'evaluarLugar', 'semanaEpi', 'seleccionarPrecauciones',
      'VERSION_PRECAUCIONES', 'cargarModelo', 'configurarFuente', 'registroDeLugar', 'registroDeSintomas',
      'registroDeReporte', 'MAX_DESCRIPCION', 'preguntasSignosAlarma', 'preguntasSintomas', 'mensajes', 'ModeloNoDisponible',
    ]
    for (const n of esperados) expect(mock, n).toHaveProperty(n)
    expect(mock.MAX_DESCRIPCION).toBe(280)
  })

  it('mensajes() trae las claves de reglas_ops.json', () => {
    expect(Object.keys(mock.mensajes()).sort()).toEqual([
      'consentimiento', 'consulta_hoy', 'consulta_vigila', 'inicio_sintomas', 'menor_de_edad', 'modelo_no_disponible',
      'no_aines', 'no_diagnostico', 'recomienda_prueba', 'riesgo_no_oficial', 'urgencias',
    ])
  })
})

describe('conversión de respuestas', () => {
  it('"no sé" y lo no preguntado quedan como no_se', () => {
    expect(respuesta3('si')).toBe('si')
    expect(respuesta3(undefined)).toBe('no_se')
    expect(respuesta3('tal vez')).toBe('no_se')
  })

  it('arma RespuestasLugar con el municipio', () => {
    const r = aRespuestasLugar({ zona: 'rural', llantas: 'si', basura: 'no', lluvia_2s: 'mucha', calor: 'mas', casos_cerca: 'no_se' }, '76001')
    expect(r).toMatchObject({ cod_divipola: '76001', zona: 'rural', llantas: 'si', basura: 'no', agua_almacenada: 'no_se', lluvia_2s: 'mucha', calor: 'mas', casos_cerca: 'no_se' })
  })

  it('arma RespuestasSintomas; embarazo solo cuenta en mujeres', () => {
    const v = { ...Object.fromEntries(ALARMA.map((id) => [`alarma_${id}`, 'no'])), fiebre: 'si', dias_enfermedad: 3, edad: 30, sexo: 'm', embarazo: 'si' }
    const r = aRespuestasSintomas(v, ALARMA, SINTOMAS)
    expect(r.alarma.sangrado).toBe('no')
    expect(r.sintomas.fiebre).toBe('si')
    expect(r.sintomas.cefalea).toBe('no_se')
    expect(r.embarazo).toBe('no')
    expect(aRespuestasSintomas({ ...v, sexo: 'f', embarazo: 'no_se' }, ALARMA, SINTOMAS).embarazo).toBe('no_se')
  })

  it('si el flujo se cortó en un signo de alarma, los no preguntados no cuentan como marcados', async () => {
    const r = aRespuestasSintomas({ [`alarma_${ALARMA[0]}`]: 'si' }, ALARMA, SINTOMAS)
    expect(r.alarma[ALARMA[0]]).toBe('si')
    for (const id of ALARMA.slice(1)) expect(r.alarma[id]).toBe('no')
    const res = await mock.evaluarSintomas(r)
    expect(res.nivel).toBe('urgencias')
    expect(res.signos_activados).toEqual([ALARMA[0]])
  })

  it('sin corte, un signo de alarma sin responder sigue contando como "no sé"', () => {
    const v = Object.fromEntries(ALARMA.slice(1).map((id) => [`alarma_${id}`, 'no']))
    expect(aRespuestasSintomas(v, ALARMA, SINTOMAS).alarma[ALARMA[0]]).toBe('no_se')
  })

  it('edad null = no sé; sexo no indicado = no_se', () => {
    const r = aRespuestasSintomas({ edad: null, dias_enfermedad: null }, ALARMA, SINTOMAS)
    expect(r.edad).toBeNull()
    expect(r.dias_enfermedad).toBeNull()
    expect(r.sexo).toBe('no_se')
  })

  it('pregunta el embarazo solo a mujeres en edad compatible', () => {
    expect(preguntarEmbarazo({ sexo: 'm', edad: 30 })).toBe(false)
    expect(preguntarEmbarazo({ sexo: 'f', edad: 30 })).toBe(true)
    expect(preguntarEmbarazo({ sexo: 'f', edad: null })).toBe(true)
    expect(preguntarEmbarazo({ sexo: 'f', edad: 7 })).toBe(false)
  })
})

describe('resultado de síntomas con la lógica real', () => {
  const sin = Object.fromEntries(ALARMA.map((id) => [id, 'no'])) as never
  const base = { alarma: sin, sintomas: Object.fromEntries(SINTOMAS.map((id) => [id, 'no'])) as never, dias_enfermedad: 2, edad: 30, sexo: 'm' as const, embarazo: 'no' as const }

  it('un signo de alarma "no sé" manda a urgencias con los avisos obligatorios', async () => {
    const r = await mock.evaluarSintomas({ ...base, alarma: { ...(sin as object), sangrado: 'no_se' } as never })
    const M = mock.mensajes()
    expect(r.nivel).toBe('urgencias')
    expect(r.mensajes).toEqual([M.urgencias, M.no_diagnostico, M.no_aines])
    expect(r.probabilidad).toBeNull()
  })

  it('fiebre + 2 síntomas típicos recomienda la prueba, y nunca dice que hay dengue', async () => {
    const r = await mock.evaluarSintomas({ ...base, sintomas: { ...(base.sintomas as object), fiebre: 'si', cefalea: 'si', malgias: 'si' } as never })
    expect(r.recomienda_prueba).toBe(true)
    expect(r.mensajes.join(' ')).not.toMatch(/tienes dengue|tiene dengue/i)
    const c = clasificarMensajes(r.mensajes, mock.mensajes())
    expect(c.prueba).toBe(true)
    expect(c.avisos).toHaveLength(2)
  })

  it('embarazo sube a consulta hoy', async () => {
    const r = await mock.evaluarSintomas({ ...base, sexo: 'f', embarazo: 'si' })
    expect(r.nivel).toBe('consulta_hoy')
    expect(r.ajuste_regla).toBe('embarazo')
  })
})

describe('evaluarLugar con la lógica real', () => {
  const paquete = { cod_divipola: '76001', nombre: 'Cali', departamento: 'Valle', version: '1', generado_en: '2026-12-01T00:00:00Z', lat: 3.4, lon: -76.5, variables_fijas: { altitud_m: 1000, pct_urbano: 0.9, anios_con_brote_5: 3, casos_hist_semana: {} }, oni: null, prediccion_vigente: null, centros: [] }
  const r = { cod_divipola: '76001', zona: 'urbana' as const, agua_almacenada: 'si' as const, cortes_agua: 'si' as const, llantas: 'si' as const, basura: 'no' as const, recipientes: 'no' as const, vegetacion: 'no' as const, lluvia_2s: 'mucha' as const, calor: 'mas' as const, casos_cerca: 'si' as const }

  it('sube niveles por reglas y devuelve 5 a 8 precauciones y hasta 3 factores', async () => {
    const x = await mock.evaluarLugar(r, paquete)
    expect(x.ajustes_reglas).toEqual(['entorno_3_factores', 'casos_cerca'])
    expect(x.explicacion_ajustes).toHaveLength(2)
    expect(x.nivel).toBe('alto')
    expect(x.precauciones.length).toBeGreaterThanOrEqual(5)
    expect(x.precauciones.length).toBeLessThanOrEqual(8)
    expect(x.factores.length).toBeLessThanOrEqual(3)
    expect(x.mensajes).toContain(mock.mensajes().riesgo_no_oficial)
  })

  it('es determinista', async () => {
    const f = new Date('2026-12-04T12:00:00')
    expect(await mock.evaluarLugar(r, paquete, f)).toEqual(await mock.evaluarLugar(r, paquete, f))
  })
})

describe('adaptador de paquete', () => {
  const p = { cod_divipola: '76001', nombre: 'Cali', departamento: 'Valle', version: '1', generado_en: '2026-12-01T00:00:00Z', lat: 3.4, lon: -76.5, variables_fijas: { altitud_m: 1000, pct_urbano: 0.9, anios_con_brote_5: 3, casos_hist_semana: {}, temp_normal: {} }, percentiles_clima: { mes: {} }, oni: { valor: 1, trimestre: 'SON', anio: 2026 }, prediccion_vigente: null, centros: [] }
  it('convierte version_precauciones null en ausente y conserva el resto', () => {
    const a = aPaqueteLogica({ ...p, version_precauciones: null })
    expect('version_precauciones' in a).toBe(false)
    expect(a.cod_divipola).toBe('76001')
    expect(aPaqueteLogica({ ...p, version_precauciones: 'prec-1' }).version_precauciones).toBe('prec-1')
  })
})

describe('reporte', () => {
  it('cuenta caracteres y detecta teléfonos o correos', () => {
    expect(contador('hola', 280)).toEqual({ usados: 4, restantes: 276, excede: false })
    expect(contador('x'.repeat(281), 280).excede).toBe(true)
    expect(pareceDatoPersonal('llamar al 300 123 4567')).toBe(true)
    expect(pareceDatoPersonal('a@b.co')).toBe(true)
    expect(pareceDatoPersonal('Llantas con agua en el lote')).toBe(false)
  })

  it('registroDeReporte rechaza más de 280 caracteres', () => {
    expect(() => mock.registroDeReporte({ tipo_reporte: 'criadero', descripcion: 'x'.repeat(281) }, { cod_divipola: '76001', celda_geo: null })).toThrow(RangeError)
  })
})
