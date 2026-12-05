import reglas from './data/reglas_ops.json';
import type { NivelRiesgo } from './tipos';

/**
 * Riesgo comparado: el nivel dice dónde queda la probabilidad del Modelo A base frente a los demás municipios
 * del país esta semana (tercio de abajo = bajo, del medio = medio, de arriba = alto).
 * El modelo base ordena municipios mejor que el azar (ROC-AUC 0,56), pero su probabilidad sale inflada por el
 * balanceo 1:1 del entrenamiento: con los umbrales absolutos del modelo, 1.119 de 1.122 municipios salían "alto".
 * Los cortes están en reglas_ops.json (lugar.cortes_comparados) con su fuente.
 */
export const CORTES_COMPARADOS = reglas.lugar.cortes_comparados;

/**
 * Regla, no IA: por encima de 2.200 m el Aedes aegypti casi no sobrevive (zona sin transmisión para el INS),
 * así que el nivel es bajo aunque el modelo diga otra cosa. Sin altitud, decide solo la probabilidad.
 */
export function nivelComparado(probabilidad: number, altitudM?: number | null): NivelRiesgo {
  if (typeof altitudM === 'number' && altitudM >= CORTES_COMPARADOS.altitud_sin_transmision_m) return 'bajo';
  if (probabilidad >= CORTES_COMPARADOS.alto) return 'alto';
  if (probabilidad >= CORTES_COMPARADOS.medio) return 'medio';
  return 'bajo';
}

/** Devuelve la predicción con el nivel comparado; si no trae probabilidad, la deja igual. */
export function conNivelComparado<T extends { probabilidad?: unknown; nivel: unknown }>(prediccion: T | null | undefined, altitudM?: number | null): T | null {
  if (!prediccion) return null;
  const p = prediccion.probabilidad;
  if (typeof p !== 'number' || !Number.isFinite(p)) return prediccion;
  return { ...prediccion, nivel: nivelComparado(p, altitudM) };
}

export const TEXTO_COMPARADO = 'Comparado con los demás municipios del país esta semana';
