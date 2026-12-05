import { describe, expect, it } from 'vitest'
import { identidad } from '../shared/ui/MenuPerfil'

describe('identidad del perfil', () => {
  it('saca nombre e iniciales del correo', () => {
    expect(identidad('maria.cuervo@salud.gov.co')).toEqual({ nombre: 'Maria', iniciales: 'MC' })
    expect(identidad('demo@alertadengue.co')).toEqual({ nombre: 'Demo', iniciales: 'DE' })
    expect(identidad('j_perez-admin@x.co').iniciales).toBe('JP')
  })
})
