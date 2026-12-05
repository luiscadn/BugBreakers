// Capas del mapa: qué dato se pinta en cada nivel y con qué textos.
// El riesgo usa el nivel que devuelve la API (umbrales del Modelo A); las demás capas se pintan por terciles.
import { MINIMO_GRUPO } from './datosMapa'

export type Capa = 'riesgo' | 'comparado' | 'casos' | 'incidencia' | 'archivo' | 'poblacion' | 'senales'

export const CAPAS: Record<Capa, { boton: string; unidad: string; sinDatos: string; decimales: number; simulada?: boolean }> = {
  riesgo: { boton: 'Riesgo de brote', unidad: '', sinDatos: 'Sin predicción', decimales: 0 },
  // Misma probabilidad del modelo, pero repartida en tercios entre las zonas visibles: sirve para priorizar
  // cuando casi todas caen en el mismo nivel del modelo.
  comparado: { boton: 'Riesgo comparado', unidad: '', sinDatos: 'Sin predicción', decimales: 0 },
  casos: { boton: 'Casos recientes', unidad: 'casos', sinDatos: 'Sin casos notificados', decimales: 0 },
  incidencia: { boton: 'Casos por 100 mil hab.', unidad: 'por 100 mil', sinDatos: 'Sin casos o sin población', decimales: 1 },
  archivo: { boton: 'Casos de 2024', unidad: 'casos', sinDatos: 'Sin casos notificados', decimales: 0 },
  poblacion: { boton: 'Población expuesta', unidad: 'personas', sinDatos: 'Sin dato de población', decimales: 0 },
  senales: {
    boton: 'Señales de la comunidad',
    unidad: 'señales',
    sinDatos: `Pocos datos (menos de ${MINIMO_GRUPO})`,
    decimales: 0,
    simulada: true,
  },
}

const enteros = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })
const unDecimal = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export const formato = (valor: number, capa?: Capa): string =>
  (capa && CAPAS[capa].decimales ? unDecimal : enteros).format(valor)

export const porcentaje = (probabilidad: number): string => `${Math.round(probabilidad * 100)} %`
