import { describe, expect, it } from 'vitest'
import type { Geometry } from 'geojson'
import { celdaEnComuna, centroCelda, puntoEnGeometria } from '../features/gestion-reportes/zona'

// Cuadrado de 0,1° con un hueco en el centro, y un segundo cuadrado aparte.
const cuadrado: Geometry = {
  type: 'Polygon',
  coordinates: [
    [[-76.6, 3.4], [-76.5, 3.4], [-76.5, 3.5], [-76.6, 3.5], [-76.6, 3.4]],
    [[-76.56, 3.44], [-76.54, 3.44], [-76.54, 3.46], [-76.56, 3.46], [-76.56, 3.44]],
  ],
}
const dos: Geometry = {
  type: 'MultiPolygon',
  coordinates: [cuadrado.coordinates, [[[-76.3, 3.4], [-76.2, 3.4], [-76.2, 3.5], [-76.3, 3.5], [-76.3, 3.4]]]],
}

describe('zona de un reporte', () => {
  it('lee el centro de la celda como [lon, lat]', () => {
    expect(centroCelda('3.45,-76.53')).toEqual([-76.53, 3.45])
    expect(centroCelda(null)).toBeNull()
    expect(centroCelda('sin zona')).toBeNull()
  })

  it('decide si un punto cae dentro, fuera o en un hueco', () => {
    expect(puntoEnGeometria([-76.58, 3.42], cuadrado)).toBe(true)
    expect(puntoEnGeometria([-76.7, 3.42], cuadrado)).toBe(false)
    expect(puntoEnGeometria([-76.55, 3.45], cuadrado)).toBe(false) // en el hueco
    expect(puntoEnGeometria([-76.25, 3.45], dos)).toBe(true) // segundo polígono
  })

  it('filtra las celdas por comuna y descarta las que no tienen zona', () => {
    expect(celdaEnComuna('3.42,-76.58', cuadrado)).toBe(true)
    expect(celdaEnComuna('3.42,-76.40', dos)).toBe(false)
    expect(celdaEnComuna(null, cuadrado)).toBe(false)
  })
})
