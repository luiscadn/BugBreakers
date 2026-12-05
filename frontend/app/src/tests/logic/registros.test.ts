// Traductor lógica → registro (contratos 4 y 6): qué viaja a /v1/sync y qué se queda en el teléfono.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  evaluarLugar, evaluarSintomas, MAX_DESCRIPCION, registroDeLugar, registroDeReporte, registroDeSintomas,
} from '../../logic';
import { lugarBase, paqueteDemo, sintomasBase, usarModelosDelDisco } from './ayuda';

beforeAll(() => usarModelosDelDisco());

const UBIC = { cod_divipola: '76834', celda_geo: '4.08,-76.19' };
const FECHA = new Date(2026, 11, 4);
const ordenadas = (o: object) => Object.keys(o).sort();

describe('registroDeLugar', () => {
  it('convierte "sí" en true y "no" / "no sé" en false, y no manda el código dentro de respuestas', async () => {
    const r = { ...lugarBase(), agua_almacenada: 'si', cortes_agua: 'no_se', casos_cerca: 'si' } as const;
    const reg = registroDeLugar(r, await evaluarLugar(r, paqueteDemo(), FECHA), UBIC);
    expect(reg.respuestas.agua_almacenada).toBe(true);
    expect(reg.respuestas.cortes_agua).toBe(false);
    expect(reg.respuestas.llantas).toBe(false);
    expect(reg.respuestas.casos_cerca).toBe(true);
    expect('cod_divipola' in reg.respuestas).toBe(false);
  });

  it('solo lleva los campos del contrato 4', async () => {
    const r = lugarBase();
    const reg = registroDeLugar(r, await evaluarLugar(r, paqueteDemo(), FECHA), UBIC);
    expect(ordenadas(reg)).toEqual(
      ['celda_geo', 'cod_divipola', 'nivel', 'probabilidad', 'respuestas', 'tipo', 'version_modelo', 'version_reglas'],
    );
    expect(ordenadas(reg.respuestas)).toEqual(
      ['agua_almacenada', 'basura', 'calor', 'casos_cerca', 'cortes_agua', 'llantas', 'lluvia_2s', 'recipientes', 'vegetacion', 'zona'],
    );
    expect(['bajo', 'medio', 'alto']).toContain(reg.nivel);
  });

  it('manda el nivel final (con reglas), no el del modelo', async () => {
    const r = { ...lugarBase(), agua_almacenada: 'si', cortes_agua: 'si', llantas: 'si', casos_cerca: 'si' } as const;
    const res = await evaluarLugar(r, paqueteDemo(), FECHA);
    expect(registroDeLugar(r, res, UBIC).nivel).toBe(res.nivel);
  });
});

describe('registroDeSintomas', () => {
  it('NO manda edad exacta, sexo, embarazo, signos activados, ajuste ni mensajes', async () => {
    const r = { ...sintomasBase(), sexo: 'f', embarazo: 'si', edad: 28 } as const;
    const res = await evaluarSintomas(r);
    const reg = registroDeSintomas(r, res, UBIC);
    expect(ordenadas(reg)).toEqual([
      'celda_geo', 'cod_divipola', 'dias_enfermedad', 'nivel', 'probabilidad', 'rango_edad', 'recomienda_prueba',
      'signo_alarma', 'sintomas', 'tipo', 'version_modelo', 'version_reglas',
    ]);
    for (const prohibido of ['edad', 'sexo', 'sexo_f', 'embarazo', 'signos_activados', 'ajuste_regla', 'mensajes']) {
      expect(prohibido in reg).toBe(false);
    }
    expect(reg.rango_edad).toBe('15-44');
  });

  it('junta los 6 signos de alarma y los 7 síntomas en un solo diccionario con si / no / no_se', async () => {
    const r = sintomasBase();
    const reg = registroDeSintomas(r, await evaluarSintomas(r), UBIC);
    expect(Object.keys(reg.sintomas)).toHaveLength(13);
    expect(Object.values(reg.sintomas).every((v) => ['si', 'no', 'no_se'].includes(v))).toBe(true);
    expect(reg.sintomas.fiebre).toBe('si');
    expect(reg.sintomas.vomito_persistente).toBe('no');
  });

  it('con signo de alarma: probabilidad null, signo_alarma true y nivel urgencias', async () => {
    const r = { ...sintomasBase(), alarma: { ...sintomasBase().alarma, sangrado: 'no_se' } } as const;
    const reg = registroDeSintomas(r, await evaluarSintomas(r), UBIC);
    expect(reg.signo_alarma).toBe(true);
    expect(reg.nivel).toBe('urgencias');
    expect(reg.probabilidad).toBeNull();
    expect(reg.sintomas.sangrado).toBe('no_se');
  });

  it('si no saben la edad, rango_edad es null (pendiente: que /v1/sync lo acepte)', async () => {
    const r = { ...sintomasBase(), edad: null };
    expect(registroDeSintomas(r, await evaluarSintomas(r), UBIC).rango_edad).toBeNull();
  });

  it.each([[0.5, '<1'], [3, '1-4'], [10, '5-14'], [30, '15-44'], [50, '45-64'], [65, '65+'], [80, '65+']])(
    'edad %s → rango %s', async (edad, rango) => {
      const r = { ...sintomasBase(), edad };
      expect(registroDeSintomas(r, await evaluarSintomas(r), UBIC).rango_edad).toBe(rango);
    },
  );
});

describe('registroDeReporte', () => {
  it('recorta espacios y deja solo los campos del contrato', () => {
    const reg = registroDeReporte({ tipo_reporte: 'criadero', descripcion: '  Llantas con agua  ' }, UBIC);
    expect(reg.descripcion).toBe('Llantas con agua');
    expect(ordenadas(reg)).toEqual(['celda_geo', 'cod_divipola', 'descripcion', 'tipo', 'tipo_reporte']);
  });

  it('descripción vacía → null', () => {
    expect(registroDeReporte({ tipo_reporte: 'casos_en_zona', descripcion: '   ' }, UBIC).descripcion).toBeNull();
  });

  it('280 caracteres pasan; 281 lanzan error (no se corta en silencio)', () => {
    expect(registroDeReporte({ tipo_reporte: 'criadero', descripcion: 'a'.repeat(MAX_DESCRIPCION) }, UBIC).descripcion)
      .toHaveLength(MAX_DESCRIPCION);
    expect(() => registroDeReporte({ tipo_reporte: 'criadero', descripcion: 'a'.repeat(MAX_DESCRIPCION + 1) }, UBIC))
      .toThrow(RangeError);
  });
});

describe('ubicación (celda de ~1 km)', () => {
  const rep = (u: { cod_divipola: string; celda_geo: string | null }) =>
    registroDeReporte({ tipo_reporte: 'criadero', descripcion: 'x' }, u);

  it('acepta celdas con exactamente 2 decimales', () => {
    expect(rep({ cod_divipola: '76001', celda_geo: '3.45,-76.53' }).celda_geo).toBe('3.45,-76.53');
  });

  it('una ubicación demasiado exacta se descarta (null), no se envía', () => {
    expect(rep({ cod_divipola: '76001', celda_geo: '3.4512,-76.5301' }).celda_geo).toBeNull();
    expect(rep({ cod_divipola: '76001', celda_geo: '3.4,-76.5' }).celda_geo).toBeNull();
  });

  it('sin GPS la celda es null', () => {
    expect(rep({ cod_divipola: '76001', celda_geo: null }).celda_geo).toBeNull();
  });

  it('el código DIVIPOLA debe tener 5 dígitos', () => {
    expect(() => rep({ cod_divipola: '761', celda_geo: null })).toThrow(RangeError);
    expect(() => rep({ cod_divipola: '', celda_geo: null })).toThrow(RangeError);
  });
});
