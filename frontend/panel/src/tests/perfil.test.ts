import { describe, expect, it } from 'vitest'
import { identidad, porDepartamento } from '../shared/ui/MenuPerfil'

describe('identidad del perfil', () => {
  it('saca nombre e iniciales del correo', () => {
    expect(identidad('maria.cuervo@salud.gov.co')).toEqual({ nombre: 'Maria', iniciales: 'MC' })
    expect(identidad('demo@alertadengue.co')).toEqual({ nombre: 'Demo', iniciales: 'DE' })
    expect(identidad('j_perez-admin@x.co').iniciales).toBe('JP')
  })
})

describe('municipios del perfil por departamento', () => {
  it('agrupa, pone primero el departamento con más municipios y ordena los nombres', () => {
    const m = (nombre: string, departamento: string) => ({ cod_divipola: nombre, nombre, departamento })
    expect(porDepartamento([m('TULUÁ', 'VALLE'), m('BUCARAMANGA', 'SANTANDER'), m('CALI', 'VALLE')])).toEqual([
      { departamento: 'VALLE', nombres: ['CALI', 'TULUÁ'] },
      { departamento: 'SANTANDER', nombres: ['BUCARAMANGA'] },
    ])
  })
})
