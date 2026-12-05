import type { TipoReporte } from '../services'

/**
 * Propone el tipo de un reporte escrito libremente ("Escribir lo que vi"). La API acepta solo tres tipos
 * (contrato 4), así que el texto libre viaja completo en `descripcion` y el tipo se propone por palabras clave;
 * la persona lo puede cambiar antes de enviar. Devuelve null si no hay pistas suficientes (entonces se le pregunta).
 */
const PISTAS: Record<TipoReporte, string[]> = {
  criadero: ['llanta', 'charco', 'agua', 'tanque', 'balde', 'botella', 'matera', 'florero', 'caneca', 'recipiente', 'basura', 'lote',
    'canaleta', 'criadero', 'larva', 'huevo', 'estancad', 'quieta', 'piscina', 'alberca', 'chatarra', 'escombro'],
  casos_en_zona: ['fiebre', 'enferm', 'dengue', 'caso', 'hospital', 'sintoma', 'contagi', 'malito', 'brote', 'urgencias'],
  fumigacion_pendiente: ['fumig', 'zancudo', 'mosquito', 'plaga', 'spray', 'veneno', 'insecticida'],
}

const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function clasificarReporte(texto: string): TipoReporte | null {
  const t = normalizar(texto)
  let mejor: TipoReporte | null = null
  let puntos = 0
  for (const tipo of Object.keys(PISTAS) as TipoReporte[]) {
    const p = PISTAS[tipo].filter((k) => t.includes(k)).length
    if (p > puntos) { puntos = p; mejor = tipo }
  }
  return mejor
}
