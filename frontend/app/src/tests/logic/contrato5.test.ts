// Contrato 5: forma (JSON Schema) y reglas de seguridad de reglas_ops.json y precauciones.json.
// Si alguien cambia la forma, este test falla y hay que avisar a José David y a Juan José.
import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import precauciones from '../../logic/data/precauciones.json';
import reglas from '../../logic/data/reglas_ops.json';
import esquemaPrecauciones from '../../logic/data/schemas/precauciones.schema.json';
import esquemaReglas from '../../logic/data/schemas/reglas_ops.schema.json';

const ajv = new Ajv({ allErrors: true, strict: false });

describe('forma (JSON Schema)', () => {
  it('reglas_ops.json cumple su esquema', () => {
    const validar = ajv.compile(esquemaReglas);
    expect(validar(reglas), ajv.errorsText(validar.errors)).toBe(true);
  });

  it('precauciones.json cumple su esquema', () => {
    const validar = ajv.compile(esquemaPrecauciones);
    expect(validar(precauciones), ajv.errorsText(validar.errors)).toBe(true);
  });

  it('el esquema rechaza un texto de más de 140 caracteres', () => {
    const malo = structuredClone(precauciones);
    malo.precauciones[0].texto = 'a'.repeat(141);
    expect(ajv.compile(esquemaPrecauciones)(malo)).toBe(false);
  });

  it('el esquema rechaza una versión sin el formato ops-AAAA.N', () => {
    expect(ajv.compile(esquemaReglas)({ ...reglas, version: 'v2' })).toBe(false);
  });
});

describe('seguridad clínica y consistencia', () => {
  it('"no sé" Y "sí" activan los signos de alarma (nunca solo "sí")', () => {
    expect([...reglas.signo_alarma_activan].sort()).toEqual(['no_se', 'si']);
  });

  it('los 6 ids de signos de alarma son los de la API', () => {
    expect(reglas.signos_alarma.map((s) => s.id)).toEqual([
      'dolor_abdominal_intenso', 'vomito_persistente', 'sangrado', 'somnolencia', 'mareo_al_pararse', 'dificultad_respirar',
    ]);
  });

  it('cada factor de entorno tiene su texto de explicación', () => {
    for (const f of reglas.lugar.factores_entorno) expect(reglas.textos_factores).toHaveProperty(f);
  });

  it('umbral medio < alto y percentiles de lluvia crecientes', () => {
    expect(reglas.lugar.umbrales_defecto.medio).toBeLessThan(reglas.lugar.umbrales_defecto.alto);
    const l = reglas.lugar.lluvia_percentil;
    expect(l.nada).toBeLessThan(l.poca);
    expect(l.poca).toBeLessThan(l.normal);
    expect(l.normal).toBeLessThan(l.mucha);
  });

  it('precauciones: ids únicos, min ≤ max ≤ 8 y toda precaución cita su fuente', () => {
    const ids = precauciones.precauciones.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(precauciones.min_acciones).toBeLessThanOrEqual(precauciones.max_acciones);
    expect(precauciones.max_acciones).toBeLessThanOrEqual(8);
    for (const p of precauciones.precauciones) expect(p.fuente.trim().length).toBeGreaterThan(0);
  });

  it('las condiciones solo usan campos que existen y valores válidos', () => {
    const campos = new Set([
      'zona', 'agua_almacenada', 'cortes_agua', 'llantas', 'basura', 'recipientes', 'vegetacion',
      'lluvia_2s', 'calor', 'casos_cerca', 'nivel', 'num_factores_entorno',
    ]);
    for (const p of precauciones.precauciones) {
      for (const c of [...p.condiciones, ...p.contraindicaciones]) {
        expect(campos.has(c.campo), `${p.id}: campo desconocido "${c.campo}"`).toBe(true);
        if (c.op === 'eq' && ['agua_almacenada', 'cortes_agua', 'llantas', 'basura', 'recipientes', 'vegetacion', 'casos_cerca'].includes(c.campo)) {
          expect(['si', 'no', 'no_se'], `${p.id}`).toContain(c.valor);
        }
      }
    }
  });

  it('con cortes de agua, "vaciar" va contraindicada (se lava y se tapa el tanque)', () => {
    const vaciar = precauciones.precauciones.find((p) => p.id === 'vaciar_recipientes_agua');
    expect(vaciar?.contraindicaciones).toContainEqual({ campo: 'cortes_agua', op: 'eq', valor: 'si' });
  });
});
