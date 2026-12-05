import { describe, expect, it } from 'vitest';
import { seleccionarPrecauciones } from '../../logic';
import type { NivelRiesgo, Respuesta3, RespuestasLugar } from '../../logic';
import { lugarBase } from './ayuda';

const niveles: NivelRiesgo[] = ['bajo', 'medio', 'alto'];
const entorno = ['agua_almacenada', 'cortes_agua', 'llantas', 'basura', 'recipientes', 'vegetacion'] as const;

/** Todas las combinaciones de sí / no / no sé del entorno (3^6 = 729) en cada nivel. */
function* combinaciones(): Generator<[NivelRiesgo, RespuestasLugar]> {
  const vals: Respuesta3[] = ['si', 'no', 'no_se'];
  for (let n = 0; n < 3 ** entorno.length; n++) {
    const r = lugarBase();
    let k = n;
    for (const campo of entorno) { r[campo] = vals[k % 3]; k = Math.floor(k / 3); }
    for (const nivel of niveles) yield [nivel, r];
  }
}

describe('seleccionarPrecauciones', () => {
  it('siempre entre 5 y 8, sin repetidas', () => {
    for (const [nivel, r] of combinaciones()) {
      const p = seleccionarPrecauciones(nivel, r);
      expect(p.length).toBeGreaterThanOrEqual(5);
      expect(p.length).toBeLessThanOrEqual(8);
      expect(new Set(p.map((x) => x.id)).size).toBe(p.length);
    }
  });

  it('con cortes de agua nunca aparece "vacía los recipientes"; aparece "lava y tapa el tanque"', () => {
    for (const [nivel, r] of combinaciones()) {
      if (r.cortes_agua !== 'si') continue;
      const ids = seleccionarPrecauciones(nivel, r).map((x) => x.id);
      expect(ids).not.toContain('vaciar_recipientes_agua');
      expect(ids).toContain('tanque_lavar_tapar');
    }
  });

  it('riesgo alto incluye repelente y toldillo', () => {
    const ids = seleccionarPrecauciones('alto', lugarBase()).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['repelente', 'toldillo']));
  });

  it('riesgo bajo no incluye precauciones de nivel alto', () => {
    for (const [nivel, r] of combinaciones()) {
      if (nivel !== 'bajo') continue;
      expect(seleccionarPrecauciones(nivel, r).some((p) => p.nivel_minimo === 'alto')).toBe(false);
    }
  });

  it('con llantas aparece la de llantas', () => {
    const r = lugarBase(); r.llantas = 'si';
    expect(seleccionarPrecauciones('bajo', r).map((x) => x.id)).toContain('llantas');
  });

  it('primero las de tus respuestas (por prioridad) y después las generales (por prioridad)', () => {
    const r = lugarBase(); r.agua_almacenada = 'si'; r.llantas = 'si';
    const p = seleccionarPrecauciones('alto', r);
    const personal = new Set(['tapar_recipientes_agua', 'vaciar_recipientes_agua', 'llantas']);
    const corte = p.findIndex((x) => !personal.has(x.id));
    expect(p.slice(0, corte).map((x) => x.id).sort()).toEqual([...personal].sort());
    const prioP = p.slice(0, corte).map((x) => x.prioridad);
    const prioG = p.slice(corte).map((x) => x.prioridad);
    expect(prioP).toEqual([...prioP].sort((a, b) => a - b));
    expect(prioG).toEqual([...prioG].sort((a, b) => a - b));
  });

  it('con solo llantas en riesgo alto, la de llantas va primero (antes que el repelente)', () => {
    const r = lugarBase(); r.llantas = 'si';
    expect(seleccionarPrecauciones('alto', r)[0].id).toBe('llantas');
  });

  it('si marcas las 6 cosas, ninguna de tus acciones queda por fuera', () => {
    const r = { ...lugarBase(), agua_almacenada: 'si', cortes_agua: 'si', llantas: 'si', basura: 'si', recipientes: 'si', vegetacion: 'si' } as const;
    const ids = seleccionarPrecauciones('alto', r).map((x) => x.id);
    for (const id of ['tanque_lavar_tapar', 'tapar_recipientes_agua', 'llantas', 'recipientes_voltear', 'basura', 'vegetacion']) expect(ids).toContain(id);
    expect(ids).not.toContain('vaciar_recipientes_agua'); // con cortes de agua no se dice "vacía"
  });

  it('es determinista', () => {
    const r = lugarBase(); r.basura = 'si';
    expect(seleccionarPrecauciones('medio', r)).toEqual(seleccionarPrecauciones('medio', r));
  });
});
