import { beforeAll, describe, expect, it } from 'vitest';
import { cargarModelo, evaluarLugar, mensajes, ModeloNoDisponible, semanaEpi } from '../../logic';
import { COMPARACION, variablesModeloA } from '../../logic/lugar';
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

  it('lluvia "normal" no aparece como factor (antes decía "por encima de lo normal")', async () => {
    const r = await evaluarLugar({ ...lugarBase(), lluvia_2s: 'normal' }, paqueteDemo(), FECHA);
    expect(r.factores.map((f) => f.variable)).not.toContain('lluvia');
  });

  it('las respuestas sí mueven la probabilidad (no todo llega en NaN)', async () => {
    const ps = new Set<number>();
    for (const lluvia_2s of ['nada', 'poca', 'normal', 'mucha'] as const) {
      for (const calor of ['menos', 'igual', 'mas'] as const) {
        ps.add((await evaluarLugar({ ...lugarBase(), lluvia_2s, calor }, paqueteDemo(), FECHA)).probabilidad);
      }
    }
    expect(ps.size).toBeGreaterThan(1);
  });

  it('sin modelo lanza ModeloNoDisponible', async () => {
    usarModelosRotos();
    await expect(evaluarLugar(lugarBase(), paqueteDemo(), FECHA)).rejects.toBeInstanceOf(ModeloNoDisponible);
    usarModelosDelDisco();
  });
});

describe('lo que se dice del nivel es honesto', () => {
  it('nunca presenta la probabilidad como "X de cada 10" y coincide con el nivel', async () => {
    for (const l of [lugarBase(), { ...lugarBase(), agua_almacenada: 'si', cortes_agua: 'si', llantas: 'si', casos_cerca: 'si' } as const]) {
      const r = await evaluarLugar(l, paqueteDemo(), FECHA)
      expect(r.frecuencia.texto).not.toMatch(/de cada|terminaron en brote\./)
      expect(r.frecuencia.texto).toBe(COMPARACION[r.nivel])
    }
  })
})

describe('variables del Modelo A real (contrato 1)', () => {
  const a = paqueteDemo().modelo_a!;
  const SEM = 48;
  const MES = 12;

  it('salen las 12 variables del JSON del modelo, en su nombre exacto', async () => {
    const meta = (await cargarModelo('riesgo')).meta;
    const v = variablesModeloA(lugarBase(), paqueteDemo(), SEM, MES);
    expect(Object.keys(v).sort()).toEqual([...meta.variables].sort());
  });

  it('con el paquete completo ninguna variable queda en NaN', () => {
    const v = variablesModeloA(lugarBase(), paqueteDemo(), SEM, MES);
    for (const [k, x] of Object.entries(v)) expect(x, k).not.toBeNull();
  });

  it('Tuluá, semana 48, diciembre, lluvia "mucha" y "más calor": cálculo del contrato 1', () => {
    const v = variablesModeloA({ ...lugarBase(), lluvia_2s: 'mucha', calor: 'mas' }, paqueteDemo(), SEM, MES);
    const pm = a.percentiles_mes['12'];
    const n = a.normales_semana['48'];
    expect(v.sem_sin).toBeCloseTo(Math.sin((2 * Math.PI * 48) / 52), 10);
    expect(v.sem_cos).toBeCloseTo(Math.cos((2 * Math.PI * 48) / 52), 10);
    expect(v.lluvia_2s).toBe(pm.lluvia_2s.p90);
    expect(v.lluvia_4s).toBe(pm.lluvia_4s.p90);
    expect(v.lluvia_anom_4s).toBeCloseTo(pm.lluvia_4s.p90 - n.lluvia_4s, 10);
    expect(v.temp_anom_2s).toBeCloseTo(pm.temp_2s.p75 - n.temp, 10);
    expect(v.hum_anom_2s).toBe(0);
    expect(v.elevacion).toBe(978);
    expect(v.log_casos_hist_semana).toBe(a.log_casos_hist_semana['48']);
    expect(v.log_casos_hist_anual).toBe(a.log_casos_hist_anual);
    expect(v.oni).toBe(2.73);
    expect(v.irca_prev).toBe(a.irca_prev);
  });

  it('"nada / poca / normal / mucha" usan p10 / p35 / p60 / p90 del mes', () => {
    const pm = a.percentiles_mes['12'].lluvia_2s;
    const val = (l: 'nada' | 'poca' | 'normal' | 'mucha') =>
      variablesModeloA({ ...lugarBase(), lluvia_2s: l }, paqueteDemo(), SEM, MES).lluvia_2s;
    expect([val('nada'), val('poca'), val('normal'), val('mucha')]).toEqual([pm.p10, pm.p35, pm.p60, pm.p90]);
  });

  it('sin bloque modelo_a: usa altitud, casos históricos (en log) y ONI del paquete actual; el resto NaN', () => {
    const p = { ...paqueteDemo(), modelo_a: null };
    const v = variablesModeloA(lugarBase(), p, SEM, MES);
    expect(v.elevacion).toBe(960);
    expect(v.log_casos_hist_semana).toBeCloseTo(Math.log1p(14.2), 10);
    expect(v.oni).toBe(2.73);
    for (const k of ['lluvia_2s', 'lluvia_4s', 'lluvia_anom_4s', 'temp_anom_2s', 'hum_anom_2s', 'log_casos_hist_anual', 'irca_prev']) {
      expect(v[k], k).toBeNull();
    }
  });

  it('sin bloque modelo_a la evaluación igual funciona (el ONNX imputa los NaN)', async () => {
    const r = await evaluarLugar(lugarBase(), { ...paqueteDemo(), modelo_a: null }, FECHA);
    expect(r.probabilidad).toBeGreaterThanOrEqual(0);
    expect(r.probabilidad).toBeLessThanOrEqual(1);
  });
});
