import { beforeAll, describe, expect, it } from 'vitest';
import { evaluarSintomas, mensajes, preguntasSignosAlarma, rangoEdad } from '../../logic';
import type { IdSignoAlarma } from '../../logic';
import { sintomasBase, usarModelosDelDisco, usarModelosRotos } from './ayuda';

beforeAll(() => usarModelosDelDisco());

const ids = preguntasSignosAlarma().map((p) => p.id);
const textoDe = (m: string[]) => m.join(' ').toLowerCase();

describe('signos de alarma (reglas OPS, van primero)', () => {
  it('hay exactamente 6 signos, con los mismos ids que la API', () => {
    expect(ids).toEqual(['dolor_abdominal_intenso', 'vomito_persistente', 'sangrado',
      'somnolencia', 'mareo_al_pararse', 'dificultad_respirar']);
  });

  it.each(ids)('"%s" = sí → urgencias sin consultar el modelo', async (id) => {
    const r = sintomasBase();
    r.alarma[id as IdSignoAlarma] = 'si';
    const res = await evaluarSintomas(r);
    expect(res.nivel).toBe('urgencias');
    expect(res.probabilidad).toBeNull();
    expect(res.version_modelo).toBe('regla-ops');
    expect(res.mensajes[0]).toBe(mensajes().urgencias);
  });

  it.each(ids)('"%s" = no sé cuenta como sí', async (id) => {
    const r = sintomasBase();
    r.alarma[id as IdSignoAlarma] = 'no_se';
    expect((await evaluarSintomas(r)).nivel).toBe('urgencias');
  });

  it('urgencias aunque no haya ningún síntoma típico', async () => {
    const r = sintomasBase();
    r.sintomas = { fiebre: 'no', cefalea: 'no', dolrretroo: 'no', malgias: 'no', artralgia: 'no', erupcionr: 'no', diarrea: 'no' };
    r.alarma.sangrado = 'si';
    expect((await evaluarSintomas(r)).nivel).toBe('urgencias');
  });
});

describe('regla de prueba: fiebre + 2 típicos', () => {
  it('fiebre + cefalea + mialgias → recomienda prueba', async () => {
    const res = await evaluarSintomas(sintomasBase());
    expect(res.recomienda_prueba).toBe(true);
    expect(res.mensajes).toContain(mensajes().recomienda_prueba);
  });
  it('fiebre + 1 típico → no', async () => {
    const r = sintomasBase();
    r.sintomas.malgias = 'no';
    expect((await evaluarSintomas(r)).recomienda_prueba).toBe(false);
  });
  it('sin fiebre → no', async () => {
    const r = sintomasBase();
    r.sintomas.fiebre = 'no';
    expect((await evaluarSintomas(r)).recomienda_prueba).toBe(false);
  });
  it('diarrea no es síntoma típico', async () => {
    const r = sintomasBase();
    r.sintomas.malgias = 'no';
    r.sintomas.diarrea = 'si';
    expect((await evaluarSintomas(r)).recomienda_prueba).toBe(false);
  });
});

describe('ajustes que suben a consulta hoy', () => {
  const casos: [string, (r: ReturnType<typeof sintomasBase>) => void, string][] = [
    ['embarazo', (r) => { r.sexo = 'f'; r.embarazo = 'si'; }, 'embarazo'],
    ['embarazo "no sé" en mujer', (r) => { r.sexo = 'f'; r.embarazo = 'no_se'; }, 'embarazo'],
    ['menor de 1 año', (r) => { r.edad = 0.5; }, 'menor_1'],
    ['mayor de 65', (r) => { r.edad = 70; }, 'mayor_65'],
  ];
  it.each(casos)('%s', async (_n, cambiar, ajuste) => {
    const r = sintomasBase();
    r.sintomas = { fiebre: 'no', cefalea: 'no', dolrretroo: 'no', malgias: 'no', artralgia: 'no', erupcionr: 'no', diarrea: 'no' };
    r.dias_enfermedad = 0;
    cambiar(r);
    const res = await evaluarSintomas(r);
    expect(res.nivel).toBe('consulta_hoy');
    expect(res.ajuste_regla).toBe(ajuste);
  });

  it('sin ajuste ni síntomas, el modelo falso da consulta y vigila', async () => {
    const r = sintomasBase();
    r.sintomas = { fiebre: 'no', cefalea: 'no', dolrretroo: 'no', malgias: 'no', artralgia: 'no', erupcionr: 'no', diarrea: 'no' };
    r.dias_enfermedad = 0;
    const res = await evaluarSintomas(r);
    expect(res.ajuste_regla).toBeNull();
    expect(res.nivel).toBe('consulta_vigila');
  });
});

describe('un "no sé" nunca baja el nivel', () => {
  it('cambiar un síntoma de "sí" a "no sé" no baja de consulta hoy a consulta y vigila por regla de alarma', async () => {
    const orden = { consulta_vigila: 0, consulta_hoy: 1, urgencias: 2 };
    for (const id of ids) {
      const conSi = sintomasBase(); conSi.alarma[id as IdSignoAlarma] = 'si';
      const conNoSe = sintomasBase(); conNoSe.alarma[id as IdSignoAlarma] = 'no_se';
      expect(orden[(await evaluarSintomas(conNoSe)).nivel]).toBeGreaterThanOrEqual(orden[(await evaluarSintomas(conSi)).nivel]);
    }
  });
});

describe('mensajes obligatorios', () => {
  it('todo resultado dice que no es diagnóstico y que no tome AINES, y nunca "tienes dengue"', async () => {
    const variantes = [sintomasBase(), { ...sintomasBase(), edad: 80 }, (() => { const r = sintomasBase(); r.alarma.sangrado = 'si'; return r; })()];
    for (const r of variantes) {
      const m = (await evaluarSintomas(r)).mensajes;
      expect(m).toContain(mensajes().no_diagnostico);
      expect(m).toContain(mensajes().no_aines);
      expect(textoDe(m)).not.toMatch(/tienes dengue/);
    }
  });
  it('ningún texto del catálogo dice "tienes dengue"', () => {
    expect(JSON.stringify(mensajes()).toLowerCase()).not.toMatch(/tienes dengue/);
  });
  it('urgencias incluye la línea 123', () => {
    expect(mensajes().urgencias).toMatch(/123/);
  });
});

describe('respaldo sin modelo', () => {
  it('si el ONNX no carga, decide la regla OPS', async () => {
    usarModelosRotos();
    const res = await evaluarSintomas(sintomasBase());
    expect(res.version_modelo).toBe('regla-ops-respaldo');
    expect(res.nivel).toBe('consulta_hoy');
    expect(res.probabilidad).toBeNull();
    usarModelosDelDisco();
  });
});

describe('rango de edad (contrato 4)', () => {
  it.each([[0.5, '<1'], [3, '1-4'], [10, '5-14'], [30, '15-44'], [50, '45-64'], [65, '65+'], [null, null]] as const)(
    '%s → %s', (e, r) => expect(rangoEdad(e)).toBe(r));
});
