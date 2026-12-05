import { describe, expect, it } from 'vitest';
import { CORTES_COMPARADOS, conNivelComparado, nivelComparado } from '../../logic/riesgoComparado';

describe('riesgo comparado', () => {
  it('reparte por tercios con los cortes de reglas_ops.json', () => {
    expect(CORTES_COMPARADOS.medio).toBeLessThan(CORTES_COMPARADOS.alto);
    expect(nivelComparado(0.3)).toBe('bajo');
    expect(nivelComparado(CORTES_COMPARADOS.medio)).toBe('medio');
    expect(nivelComparado(0.7)).toBe('medio');
    expect(nivelComparado(CORTES_COMPARADOS.alto)).toBe('alto');
    expect(nivelComparado(0.9)).toBe('alto');
  });

  it('con las probabilidades reales ya no sale todo alto', () => {
    // Muestra de producción (semana 48 de 2026): con los umbrales absolutos del modelo (0,15 y 0,24), las 6 eran "alto".
    const muestra = [0.26, 0.44, 0.6, 0.67, 0.75, 0.92].map(nivelComparado);
    expect(muestra).toEqual(['bajo', 'bajo', 'bajo', 'medio', 'alto', 'alto']);
  });

  it('por encima de 2.200 m es bajo aunque el modelo diga alto (Bogotá)', () => {
    expect(nivelComparado(0.78, 2600)).toBe('bajo');
    expect(nivelComparado(0.78, 1000)).toBe('alto');
    expect(nivelComparado(0.78, null)).toBe('alto');
    expect(conNivelComparado({ probabilidad: 0.78, nivel: 'alto' }, 2600)).toEqual({ probabilidad: 0.78, nivel: 'bajo' });
  });

  it('cambia el nivel de la predicción del paquete y respeta lo que no trae probabilidad', () => {
    expect(conNivelComparado({ probabilidad: 0.5, nivel: 'alto', factores: [] })).toEqual({ probabilidad: 0.5, nivel: 'bajo', factores: [] });
    expect(conNivelComparado({ nivel: 'alto' })).toEqual({ nivel: 'alto' });
    expect(conNivelComparado(null)).toBeNull();
  });
});
