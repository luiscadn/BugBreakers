import { describe, expect, it } from 'vitest'
import { esCentroParaDengue, filtrarCentros, nombreBase } from '../../components/filtroCentros'

const c = (nombre: string, extra: Partial<{ tiene_urgencias: boolean; lat: number; lon: number; telefono: string }> = {}) =>
  ({ id: nombre, nombre, tipo: 'IPS privada', ...extra })

describe('solo centros útiles para el dengue', () => {
  it.each([
    'Ortodoncia Sonrisa Perfecta', 'Clínica Odontológica Dental Care', 'Óptica Visión Total', 'Centro de Estética Belleza Spa',
    'Consultorio de Psicología', 'Fisioterapia y Rehabilitación Integral', 'Laboratorio Clínico', 'Droguería La Economía',
    'Aic Atencion Integral En Casa Sede Tulua', 'Veterinaria Mascotas',
    'Salud Auditiva Empresarial Ltda. Sae Ltda', 'Oral Center', 'Centro Auditivo del Valle', 'Otorrino Especialistas',
    'DENTHAUS S.A.S.', 'CLINICA ORTHODENTX', 'DERMAVIDA SAS', 'PROMOSALUD IPS-PROGRAMA VISUAL', 'IPS MEDILAB SAS',
    'COSMITET LTDA- HOSPITALIZACION EN CASA', 'Provida # 7', 'Centro de Reconocimiento de Conductores Avalamos Ltda', 'A A Splendor Center', 'Galileo', 'LIGA SANTANDEREANA CONTRA EL CANCER', 'E.S.E. HOSPITAL DEPARTAMENTAL PSIQUIATRICO UNIVERSITARIO DEL VALLE',
  ])('saca "%s"', (nombre) => {
    expect(esCentroParaDengue(c(nombre))).toBe(false)
  })

  it.each([
    'ESE Hospital Municipal Rubén Cruz Vélez', 'IPS Clínica Oriente', 'Puesto De Salud Barragan', 'Centro de Salud Floralia',
    'Policlinico y Laboratorio de Diagnostico del Sur Numero 2', 'Urgencias Foscal', 'Centro Médico Imbanaco',
    'Uba Coomeva Tequendama', 'IPS Sinergia Salud', 'Cruz Roja Colombiana - Seccional Valle del Cauca', 'Puesto De Salud La Independencia', 'PUESTO DE SALUD VISTA HERMOSA', 'CLINICA MATERNO INFANTIL SAN LUIS SA', 'PEDIATRAS ASOCIADOS LTDA',
  ])('deja "%s"', (nombre) => {
    expect(esCentroParaDengue(c(nombre))).toBe(true)
  })

  it('nunca saca un centro con urgencias, aunque su nombre suene a otra cosa', () => {
    expect(esCentroParaDengue(c('Unidad Dental y Urgencias Norte', { tiene_urgencias: true }))).toBe(true)
  })
})

describe('sin duplicados', () => {
  it('reconoce el mismo puesto de salud con nombres distintos', () => {
    expect(nombreBase('IPS ESE Hospital Municipal Rubén Cruz Vélez - Puesto de Salud Nariño')).toBe(nombreBase('Puesto De Salud Nariño'))
  })

  it('deja uno solo, el más completo (con ubicación y teléfono), y conserva el orden', () => {
    const lista = [
      c('Hospital A', { lat: 4, lon: -76 }),
      c('Puesto De Salud Nariño'),
      c('IPS ESE Hospital Municipal Rubén Cruz Vélez - Puesto de Salud Nariño', { lat: 4.1, lon: -76.2, telefono: '6022' }),
      c('Ortodoncia Sonrisa'),
    ]
    expect(filtrarCentros(lista).map((x) => x.nombre)).toEqual(['Hospital A', 'IPS ESE Hospital Municipal Rubén Cruz Vélez - Puesto de Salud Nariño'])
  })
})
