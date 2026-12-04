import { beforeAll, describe, expect, it } from 'vitest';
import { evaluarLugar, mensajes, ModeloNoDisponible, semanaEpi } from '../../logic';
import { lugarBase, paqueteDemo, usarModelosDelDisco, usarModelosRotos } from './ayuda';

beforeAll(() => usarModelosDelDisco());
const FECHA = new Date(2026, 11, 4);

describe('semana epidemiológica (igual que la API)', () => {
  it.each([
    [new Date(2026, 11, 4), 2026, 48],
    [new Date(2024, 11, 29), 2025, 1],
    [new Date(2026, 0, 1), 2025, 53],
    [new Date(2026, 0, 4), 2026, 1],
  ])('%s', (f, anio, semana) => expect(semanaEpi(f)).toEqual({ anio, semana }));
});

describe('evaluarLugar', () => {
  it('sin factores: nivel del modelo, aviso de no oficial y frecuencia coherente', async () => {
    const r = await evaluarLugar(lugarBase(), paqueteDemo(), FECHA);
    expect(r.nivel).toBe(r.nivel_modelo);
    expect(r.ajustes_reglas).toEqual([]);
    expect(r.mensajes).toContain(mensajes().riesgo_no_oficial);
    expect(r.frecuencia.brotes).toBe(Math.round(r.probabilidad * 10));
    expect(r.semana_epi).toBe(48);
    expect(r.precauciones.length).toBeGreaterThanOrEqual(5);
  });

  it('3 factores de entorno + casos cerca suben dos escalones (como en la API)', async () => {
    const l = { ...lugarBase(), agua_almacenada: 'si', cortes_agua: 'si', llantas: 'si', casos_cerca: 'si' } as const;
    const r = await evaluarLugar(l, paqueteDemo(), FECHA);
    expect(r.ajustes_reglas).toEqual(['entorno_3_factores', 'casos_cerca']);
    expect(r.nivel).toBe('alto');
    expect(r.explicacion_ajustes).toHaveLength(2);
    expect(r.factores.length).toBeLessThanOrEqual(3);
  });

  it('2 factores de entorno no suben', async () => {
    const l = { ...lugarBase(), agua_almacenada: 'si', llantas: 'si' } as const;
    expect((await evaluarLugar(l, paqueteDemo(), FECHA)).ajustes_reglas).toEqual([]);
  });

  it('"no sé" en casos cerca no baja el nivel', async () => {
    const no = await evaluarLugar({ ...lugarBase(), casos_cerca: 'no' }, paqueteDemo(), FECHA);
    const ns = await evaluarLugar({ ...lugarBase(), casos_cerca: 'no_se' }, paqueteDemo(), FECHA);
    const o = { bajo: 0, medio: 1, alto: 2 };
    expect(o[ns.nivel]).toBeGreaterThanOrEqual(o[no.nivel]);
  });

  it('mucha lluvia aparece como factor', async () => {
    const r = await evaluarLugar({ ...lugarBase(), lluvia_2s: 'mucha' }, paqueteDemo(), FECHA);
    expect(r.factores.map((f) => f.variable)).toContain('lluvia');
  });

  it('más lluvia nunca baja la probabilidad con el modelo falso', async () => {
    const poca = await evaluarLugar({ ...lugarBase(), lluvia_2s: 'poca' }, paqueteDemo(), FECHA);
    const mucha = await evaluarLugar({ ...lugarBase(), lluvia_2s: 'mucha' }, paqueteDemo(), FECHA);
    expect(mucha.probabilidad).toBeGreaterThanOrEqual(poca.probabilidad);
  });

  it('sin modelo lanza ModeloNoDisponible', async () => {
    usarModelosRotos();
    await expect(evaluarLugar(lugarBase(), paqueteDemo(), FECHA)).rejects.toBeInstanceOf(ModeloNoDisponible);
    usarModelosDelDisco();
  });
});
