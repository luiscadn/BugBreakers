import { describe, expect, it } from 'vitest'
import { anchos } from '../shared/xlsx'
import { filasMunicipios, type Municipio } from '../features/ranking-mapa/logica'

const mun = (cod: string, casos: number | null): Municipio => ({
  cod, cod_dpto: cod.slice(0, 2), nombre: `M${cod}`, departamento: 'D', lat: 4, lon: -75,
  contexto: { poblacion: null, pct_urbano: null, altitud_m: null, irca: null },
  observado: { casos_4s: null, incidencia_4s: null, semanas_sobre_canal_4s: null, casos_anio: casos, anios_con_brote_5: null },
  modelo: { nivel: 'sin_datos', probabilidad: null },
  comunidad: { senales_7d: null },
})

describe('descargas en Excel', () => {
  it('las filas del mapa: encabezado, orden por el color y números como números', () => {
    const f = filasMunicipios([mun('76001', 10), mun('76834', 300)], 'casos_anio')
    expect(f[0][0]).toBe('cod')
    expect(f[1][0]).toBe('76834')
    expect(f[1][3]).toBe(300) // número, no texto: Excel lo puede sumar
    expect(f[2][5]).toBeNull() // sin dato = celda vacía
  })

  it('el ancho de columna sigue al texto más largo, con tope', () => {
    expect(anchos([['a', 'b'], ['xxxxxxxxxxxx', 'y'.repeat(80)]])).toEqual([{ width: 14 }, { width: 45 }])
  })
})
