// Los 3 casos de la demo (síntomas). Si algo de las reglas o de los modelos los cambia, este test avisa
// ANTES de la presentación.
//  1. Urgencias           → por reglas (no depende del modelo).
//  2. Consulta hoy+prueba → por reglas (embarazo + fiebre + 2 síntomas típicos).
//  3. Consulta y vigila   → depende del modelo: persona de 30 años con solo fiebre (2 días). Con el ONNX
//                           falso da 0,216 (< 0,30). Si al llegar el modelo real de Carol este test falla,
//                           NO es un error de la app: hay que escoger otro caso de demo (el mismo test dice cuál
//                           probabilidad dio) y actualizar docs/demo.md.
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  cargarModelo, evaluarSintomas, mensajes, type RespuestasSintomas, type Respuesta3,
} from '../../logic';
import { DIR_MODELOS, leerCasos, sintomasBase, usarModelosDelDisco, usarModelosRotos } from './ayuda';

const M = mensajes();
beforeAll(() => usarModelosDelDisco());

describe('Demo 1 · urgencias', () => {
  const r: RespuestasSintomas = { ...sintomasBase(), alarma: { ...sintomasBase().alarma, vomito_persistente: 'si' } };

  it('un signo de alarma → urgencias, sin modelo, con la línea 123', async () => {
    const res = await evaluarSintomas(r);
    expect(res.nivel).toBe('urgencias');
    expect(res.probabilidad).toBeNull();
    expect(res.version_modelo).toBe('regla-ops');
    expect(res.signos_activados).toEqual(['vomito_persistente']);
    expect(res.mensajes[0]).toBe(M.urgencias);
    expect(M.urgencias).toContain('123');
    expect(res.mensajes).toContain(M.no_aines);
  });

  it('"no sé" en un signo de alarma también es urgencias', async () => {
    const res = await evaluarSintomas({ ...r, alarma: { ...sintomasBase().alarma, mareo_al_pararse: 'no_se' } });
    expect(res.nivel).toBe('urgencias');
    expect(res.signos_activados).toEqual(['mareo_al_pararse']);
  });
});

describe('Demo 2 · consulta hoy con prueba recomendada', () => {
  const r: RespuestasSintomas = { ...sintomasBase(), sexo: 'f', edad: 28, embarazo: 'si' };

  it('embarazo + fiebre + cefalea + mialgias → consulta hoy, ajuste por embarazo y prueba', async () => {
    const res = await evaluarSintomas(r);
    expect(res.nivel).toBe('consulta_hoy');
    expect(res.ajuste_regla).toBe('embarazo');
    expect(res.recomienda_prueba).toBe(true);
    expect(res.signo_alarma).toBe(false);
    expect(res.mensajes[0]).toBe(M.consulta_hoy);
    expect(res.mensajes).toContain(M.recomienda_prueba);
    expect(res.mensajes).toContain(M.no_diagnostico);
    expect(res.mensajes).toContain(M.no_aines);
  });
});

describe('Demo 3 · consulta y vigila', () => {
  const SINTOMAS = ['fiebre', 'cefalea', 'dolrretroo', 'malgias', 'artralgia', 'erupcionr', 'diarrea'] as const;
  const a3 = (v: number | null): Respuesta3 => (v === 1 ? 'si' : v === 0 ? 'no' : 'no_se');

  const caso: RespuestasSintomas = {
    ...sintomasBase(),
    // fiebre + dolor detrás de los ojos (1 típico: no activa la regla de prueba). Modelo B v2.0.0: 0,176 < 0,4154.
    sintomas: { ...sintomasBase().sintomas, cefalea: 'no', malgias: 'no', dolrretroo: 'si' },
    dias_enfermedad: 3, edad: 30, sexo: 'm', embarazo: 'no',
  };

  it('hombre de 30 años con fiebre y dolor detrás de los ojos → consulta y vigila, sin prueba ni ajustes', async () => {
    const res = await evaluarSintomas(caso);
    const umbral = (await cargarModelo('sintomas')).meta.umbrales?.prioridad_hoy ?? 0.3;
    expect(res.probabilidad, `probabilidad ${res.probabilidad} vs umbral ${umbral}: cambia el caso de demo`).toBeLessThan(umbral);
    expect(res.nivel).toBe('consulta_vigila');
    expect(res.ajuste_regla).toBeNull();
    expect(res.recomienda_prueba).toBe(false);
    expect(res.signo_alarma).toBe(false);
    expect(res.mensajes[0]).toBe(M.consulta_vigila);
    expect(res.mensajes).toContain(M.no_aines);
  });

  it('con un caso de casos_prueba_sintomas.json bajo el umbral → consulta y vigila (se omite si ninguno es reconstruible)', async (ctx) => {
    const modelo = await cargarModelo('sintomas');
    const umbral = modelo.meta.umbrales?.prioridad_hoy ?? 0.3;
    const casos = leerCasos(path.join(DIR_MODELOS, 'casos_prueba_sintomas.json'));
    const vars = (c: { entrada: (number | null)[] }) =>
      Object.fromEntries(modelo.meta.variables.map((v, i) => [v, c.entrada[i]]));
    // Reconstruible = síntomas 0/1/null, días 0–30 o null, edad 1–65 (sin reglas que la suban), sexo 0/1/null.
    const limpio = (c: { entrada: (number | null)[] }) => {
      const v = vars(c);
      const dias = v.dias_enfermedad;
      const edad = v.edad;
      return SINTOMAS.every((s) => [0, 1, null].includes(v[s])) &&
        (dias === null || (dias >= 0 && dias <= 30)) &&
        edad !== null && edad >= 1 && edad <= 65 && [0, 1, null].includes(v.sexo_f);
    };
    const elegido = casos.filter((c) => c.probabilidad < umbral && limpio(c)).sort((a, b) => a.probabilidad - b.probabilidad)[0];
    if (!elegido) return ctx.skip();

    const v = vars(elegido);
    const res = await evaluarSintomas({
      ...sintomasBase(),
      sintomas: Object.fromEntries(SINTOMAS.map((s) => [s, a3(v[s])])) as RespuestasSintomas['sintomas'],
      dias_enfermedad: v.dias_enfermedad, edad: v.edad,
      sexo: v.sexo_f === 1 ? 'f' : v.sexo_f === 0 ? 'm' : 'no_se', embarazo: 'no',
    });
    expect(res.nivel).toBe('consulta_vigila');
    expect(Math.abs((res.probabilidad as number) - elegido.probabilidad)).toBeLessThan(1e-4);
  });

  it('sin modelo (el ONNX no carga) decide la regla: fiebre sola → consulta y vigila', async () => {
    usarModelosRotos();
    try {
      const res = await evaluarSintomas(caso);
      expect(res.version_modelo).toBe('regla-ops-respaldo');
      expect(res.recomienda_prueba).toBe(false);
      expect(res.nivel).toBe('consulta_vigila');
    } finally {
      usarModelosDelDisco();
    }
  });
});
