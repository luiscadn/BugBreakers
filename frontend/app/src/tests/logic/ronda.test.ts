import { describe, expect, it } from 'vitest'
import precauciones from '../../logic/data/precauciones.json'
import { ACCIONES_RONDA, actualizarRonda, crearRonda, marcar, nuevaSemana, progreso, proximaRonda, racha, vencida } from '../../logic/ronda'

const HOY = new Date(2026, 11, 5, 9)
const dia = (n: number) => new Date(2026, 11, 5 + n, 18)

describe('crear la ronda', () => {
  it('solo toma las tareas de la casa (no los hábitos) y siempre incluye recorrer la casa', () => {
    const r = crearRonda([{ id: 'tanque_lavar_tapar' }, { id: 'repelente' }, { id: 'llantas' }, { id: 'toldillo' }], '76834', HOY)
    expect(r.acciones.map((a) => a.id)).toEqual(['tanque_lavar_tapar', 'llantas', 'revision_semanal'])
    expect(r.acciones.every((a) => !a.hecha)).toBe(true)
    expect(r.inicio).toBe('2026-12-05')
  })

  it('cada acción de la ronda existe en el catálogo de precauciones', () => {
    const ids = new Set(precauciones.precauciones.map((p) => p.id))
    for (const id of Object.keys(ACCIONES_RONDA)) expect(ids.has(id), id).toBe(true)
  })
})

describe('progreso', () => {
  it('marca, desmarca y calcula el porcentaje', () => {
    let r = crearRonda([{ id: 'tanque_lavar_tapar' }, { id: 'llantas' }, { id: 'basura' }], '76834', HOY)
    expect(progreso(r)).toEqual({ hechas: 0, total: 4, porcentaje: 0 })
    r = marcar(r, 'llantas', true, HOY)
    r = marcar(r, 'basura', true, HOY)
    expect(progreso(r)).toEqual({ hechas: 2, total: 4, porcentaje: 50 })
    r = marcar(r, 'basura', false, HOY)
    expect(progreso(r).hechas).toBe(1)
    expect(r.acciones.find((a) => a.id === 'basura')?.hecha_en).toBeNull()
  })
})

describe('semana a semana (ciclo del mosquito)', () => {
  it('vence a los 7 días y la próxima ronda es en 7 días', () => {
    const r = crearRonda([{ id: 'llantas' }], '76834', HOY)
    expect(proximaRonda(r)).toBe('2026-12-12')
    expect(vencida(r, dia(6))).toBe(false)
    expect(vencida(r, dia(7))).toBe(true)
  })

  it('una semana nueva guarda la anterior en el historial y desmarca todo', () => {
    let r = crearRonda([{ id: 'llantas' }, { id: 'basura' }], '76834', HOY)
    r = marcar(marcar(r, 'llantas', true), 'basura', true)
    r = nuevaSemana(r, dia(7))
    expect(r.historial).toEqual([{ inicio: '2026-12-05', hechas: 2, total: 3 }])
    expect(progreso(r).hechas).toBe(0)
    expect(r.inicio).toBe('2026-12-12')
  })

  it('la racha cuenta semanas seguidas con al menos el 80 % hecho', () => {
    let r = crearRonda([{ id: 'llantas' }, { id: 'basura' }, { id: 'vegetacion' }, { id: 'floreros' }], '76834', HOY) // 5 acciones
    const todas = (x: typeof r) => x.acciones.reduce((acc, a) => marcar(acc, a.id, true), x)
    r = nuevaSemana(todas(r), dia(7))                        // 5/5 ✓
    r = nuevaSemana(marcar(marcar(marcar(marcar(r, 'llantas', true), 'basura', true), 'vegetacion', true), 'floreros', true), dia(14)) // 4/5 = 80 % ✓
    expect(racha(r)).toBe(2)
    r = todas(r)                                              // semana actual completa
    expect(racha(r)).toBe(3)
    r = nuevaSemana(marcar(r, 'llantas', false), dia(21))     // 4/5 ✓ → 4 seguidas
    r = nuevaSemana(r, dia(28))                               // 0/5 ✗ rompe la racha
    expect(racha(r)).toBe(0)
  })
})

describe('actualizar con un resultado nuevo', () => {
  it('sin ronda previa la crea', () => {
    expect(actualizarRonda(null, [{ id: 'llantas' }], '76834', HOY).acciones.map((a) => a.id)).toEqual(['llantas', 'revision_semanal'])
  })

  it('en la misma semana conserva lo marcado y ajusta las acciones', () => {
    let r = crearRonda([{ id: 'llantas' }, { id: 'basura' }], '76834', HOY)
    r = marcar(r, 'llantas', true, HOY)
    const u = actualizarRonda(r, [{ id: 'llantas' }, { id: 'vegetacion' }], '76834', dia(2))
    expect(u.acciones.map((a) => [a.id, a.hecha])).toEqual([['llantas', true], ['vegetacion', false], ['revision_semanal', false]])
    expect(u.inicio).toBe(r.inicio)
  })

  it('si la semana venció, la pasa al historial y empieza otra', () => {
    const r = marcar(crearRonda([{ id: 'llantas' }], '76834', HOY), 'llantas', true, HOY)
    const u = actualizarRonda(r, [{ id: 'llantas' }], '76834', dia(8))
    expect(u.historial).toHaveLength(1)
    expect(u.acciones.every((a) => !a.hecha)).toBe(true)
  })
})
