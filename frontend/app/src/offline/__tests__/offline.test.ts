import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockDb } from './mockDb';

vi.mock('../db', async () => {
  const { MockAlertaDengueDB, mockDb: instancia } = await import('./mockDb');
  return {
    AlertaDengueDB: MockAlertaDengueDB,
    db: instancia,
  };
});

import {
  borrarMisDatos,
  buscarMunicipioMasCercano,
  centrosOrdenados,
  enviarAhora,
  guardarRegistro,
  haversineKm,
  listarRegistros,
  paqueteMunicipio,
  pendientes,
  redondearCeldaGeo,
} from '../index';
import type { MunicipioCoord } from '../geo';
import type {
  CentroPaquete,
  PaqueteMunicipio,
  RegistroNuevo,
} from '../types';

const PATRON_CELDA_GEO = /^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$/;
const PATRON_UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const CATALOGO_MUNICIPIOS_REAL: MunicipioCoord[] = [
  {
    cod: '05001',
    nombre: 'MEDELLÍN',
    depto: 'ANTIOQUIA',
    lat: 6.24663,
    lon: -75.58177,
  },
  {
    cod: '05266',
    nombre: 'ENVIGADO',
    depto: 'ANTIOQUIA',
    lat: 6.16669,
    lon: -75.58219,
  },
  {
    cod: '11001',
    nombre: 'BOGOTÁ, D.C.',
    depto: 'BOGOTÁ, D.C.',
    lat: 4.64925,
    lon: -74.10728,
  },
  {
    cod: '76001',
    nombre: 'SANTIAGO DE CALI',
    depto: 'VALLE DEL CAUCA',
    lat: 3.41369,
    lon: -76.52133,
  },
  {
    cod: '76520',
    nombre: 'PALMIRA',
    depto: 'VALLE DEL CAUCA',
    lat: 3.53944,
    lon: -76.30361,
  },
];

function crearEvaluacionLugar(
  overrides: Partial<RegistroNuevo> = {},
): RegistroNuevo {
  return {
    tipo: 'evaluacion_lugar',
    cod_divipola: '76001',
    celda_geo: '3.41,-76.52',
    respuestas: {
      zona: 'urbana',
      agua_almacenada: true,
      cortes_agua: true,
      llantas: false,
      basura: false,
      recipientes: true,
      vegetacion: false,
      lluvia_2s: 'mucha',
      calor: 'mas',
      casos_cerca: false,
    },
    probabilidad: 0.41,
    nivel: 'medio',
    version_modelo: '1.0.0',
    version_reglas: 'ops-2026.1',
    ...overrides,
  };
}

function crearTestSintomas(
  overrides: Partial<RegistroNuevo> = {},
): RegistroNuevo {
  return {
    tipo: 'test_sintomas',
    cod_divipola: '76001',
    celda_geo: '3.41,-76.52',
    rango_edad: '15-44',
    sintomas: {
      fiebre: 'si',
      cefalea: 'si',
      erupcionr: 'no',
      dolor_abdominal_intenso: 'no',
    },
    dias_enfermedad: 2,
    signo_alarma: false,
    recomienda_prueba: true,
    nivel: 'consulta_hoy',
    probabilidad: 0.27,
    version_modelo: '1.0.0',
    version_reglas: 'ops-2026.1',
    ...overrides,
  };
}

function crearReporte(overrides: Partial<RegistroNuevo> = {}): RegistroNuevo {
  return {
    tipo: 'reporte',
    cod_divipola: '76001',
    celda_geo: null,
    tipo_reporte: 'criadero',
    descripcion: 'Llantas con agua estancada en lote baldío',
    ...overrides,
  };
}

function crearPaqueteEjemplo(
  overrides: Partial<PaqueteMunicipio> = {},
): PaqueteMunicipio {
  return {
    cod_divipola: '76001',
    nombre: 'CALI',
    departamento: 'VALLE DEL CAUCA',
    version: '2026-W49',
    generado_en: new Date().toISOString(),
    lat: 3.41369,
    lon: -76.52133,
    variables_fijas: {
      altitud_m: 1009,
      pct_urbano: null,
      anios_con_brote_5: 3,
      casos_hist_semana: { '49': 46.2 },
      temp_normal: { '49': 24.3 },
    },
    percentiles_clima: {
      mes: {
        '12': {
          lluvia_2s: { p10: 12, p35: 28, p60: 45, p90: 90 },
          lluvia_4s: { p10: 30, p35: 62, p60: 98, p90: 175 },
          temp_2s: { p25: 23.4, p50: 24.1, p75: 24.9 },
          humedad_2s: { p25: 73, p50: 78.5, p75: 84 },
        },
      },
    },
    oni: { valor: 0.5, trimestre: 'SON', anio: 2026 },
    prediccion_vigente: {
      anio: 2026,
      semana_epi: 49,
      horizonte: 't+2 a t+4',
      probabilidad: 0.41,
      nivel: 'medio',
      factores: [
        {
          variable: 'lluvia_4s',
          texto: 'Lluvias por encima de lo normal en las últimas 4 semanas',
        },
      ],
      version_modelo: '1.0.0',
      emitida_en: new Date().toISOString(),
    },
    centros: [],
    version_precauciones: '1.0.0',
    ...overrides,
  };
}

function respuestaJson(datos: unknown, status = 200): Response {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Módulo offline, geolocalización y sync', () => {
  beforeEach(async () => {
    await mockDb.resetAll();
    // Por defecto mantenemos navigator.onLine = false para evitar auto-sync en segundo plano al guardar.
    vi.stubGlobal('navigator', { onLine: false });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('redondearCeldaGeo', () => {
    it('formatea valores enteros y decimales negativos con exactamente 2 decimales', () => {
      const casos: Array<[number, number, string]> = [
        [3.4, -76.5, '3.40,-76.50'],
        [4, -74, '4.00,-74.00'],
        [3.4372, -76.5225, '3.44,-76.52'],
        [-4.2, -69.9, '-4.20,-69.90'],
        [-0.001, 0.001, '0.00,0.00'],
      ];

      for (const [lat, lon, esperado] of casos) {
        const resultado = redondearCeldaGeo(lat, lon);
        expect(resultado).toBe(esperado);
        expect(resultado).toMatch(PATRON_CELDA_GEO);
      }
    });

    it('lanza RangeError cuando latitud o longitud no son finitas', () => {
      expect(() => redondearCeldaGeo(Number.NaN, -76.5)).toThrow(RangeError);
      expect(() => redondearCeldaGeo(3.4, Number.POSITIVE_INFINITY)).toThrow(
        RangeError,
      );
    });
  });

  describe('haversineKm y centrosOrdenados', () => {
    it('calcula distancia 0 para el mismo punto y distancia aproximada correcta entre Cali y Medellín', () => {
      const cali = { lat: 3.41369, lon: -76.52133 };
      const medellin = { lat: 6.24663, lon: -75.58177 };

      expect(haversineKm(cali, cali)).toBe(0);

      const distancia = haversineKm(cali, medellin);
      expect(distancia).toBeGreaterThan(325);
      expect(distancia).toBeLessThan(340);
      expect(haversineKm(medellin, cali)).toBeCloseTo(distancia, 6);
    });

    it('ordena los centros por cercanía y deja al final los centros sin coordenadas', () => {
      const centros: CentroPaquete[] = [
        {
          id: 'centro-sin-coords',
          nombre: 'Puesto Rural Sin GPS',
          direccion: 'Vereda X',
          telefono: null,
          lat: null,
          lon: null,
          tipo: 'IPS pública',
          tiene_urgencias: false,
        },
        {
          id: 'centro-lejano',
          nombre: 'Hospital Norte',
          direccion: 'Calle 70',
          telefono: null,
          lat: 3.49,
          lon: -76.48,
          tipo: 'IPS pública',
          tiene_urgencias: true,
        },
        {
          id: 'centro-cercano',
          nombre: 'Hospital Universitario del Valle',
          direccion: 'Calle 5 # 36-08',
          telefono: '6026206000',
          lat: 3.4294,
          lon: -76.5444,
          tipo: 'IPS pública',
          tiene_urgencias: true,
        },
        {
          id: 'centro-medio',
          nombre: 'IPS Joaquín Paz Borrero',
          direccion: 'Calle 72U # 28-00',
          telefono: null,
          lat: 3.4268,
          lon: -76.4892,
          tipo: 'IPS pública',
          tiene_urgencias: true,
        },
      ];

      const ordenados = centrosOrdenados(centros, {
        lat: 3.429,
        lon: -76.544,
      });

      expect(ordenados.map((c) => c.id)).toEqual([
        'centro-cercano',
        'centro-medio',
        'centro-lejano',
        'centro-sin-coords',
      ]);
      expect(ordenados[0].distancia_km).not.toBeNull();
      expect(ordenados[0].distancia_km as number).toBeLessThan(
        ordenados[1].distancia_km as number,
      );
      expect(ordenados[1].distancia_km as number).toBeLessThan(
        ordenados[2].distancia_km as number,
      );
      expect(ordenados[3].distancia_km).toBeNull();
    });

    it('devuelve distancia_km: null y conserva el orden cuando no hay coordenadas del usuario', () => {
      const centros: CentroPaquete[] = [
        {
          id: 'c1',
          nombre: 'Centro 1',
          direccion: 'Dir 1',
          telefono: null,
          lat: 3.42,
          lon: -76.52,
          tipo: 'IPS pública',
          tiene_urgencias: true,
        },
        {
          id: 'c2',
          nombre: 'Centro 2',
          direccion: 'Dir 2',
          telefono: null,
          lat: 3.45,
          lon: -76.55,
          tipo: 'IPS pública',
          tiene_urgencias: false,
        },
      ];

      const sinNull = centrosOrdenados(centros, null);
      const sinUndefined = centrosOrdenados(centros);

      expect(sinNull.map((c) => c.id)).toEqual(['c1', 'c2']);
      expect(sinNull.every((c) => c.distancia_km === null)).toBe(true);
      expect(sinUndefined.every((c) => c.distancia_km === null)).toBe(true);
    });
  });

  describe('buscarMunicipioMasCercano', () => {
    it('encuentra Cali (76001) y Medellín (05001) usando el formato de municipios_coords.json', () => {
      const cercaCali = buscarMunicipioMasCercano(
        3.4372,
        -76.5225,
        CATALOGO_MUNICIPIOS_REAL,
      );
      expect(cercaCali).not.toBeNull();
      expect(cercaCali?.cod).toBe('76001');
      expect(cercaCali?.nombre).toBe('SANTIAGO DE CALI');

      const cercaMedellin = buscarMunicipioMasCercano(
        6.2518,
        -75.5636,
        CATALOGO_MUNICIPIOS_REAL,
      );
      expect(cercaMedellin).not.toBeNull();
      expect(cercaMedellin?.cod).toBe('05001');
      expect(cercaMedellin?.nombre).toBe('MEDELLÍN');
    });

    it('retorna null si el catálogo está vacío o las coordenadas son inválidas', () => {
      expect(buscarMunicipioMasCercano(3.41, -76.52, [])).toBeNull();
      expect(
        buscarMunicipioMasCercano(
          Number.NaN,
          -76.52,
          CATALOGO_MUNICIPIOS_REAL,
        ),
      ).toBeNull();
    });
  });

  describe('guardarRegistro y pendientes', () => {
    it('con consentimiento=false guarda estado_sync="local" y pendientes() no lo cuenta', async () => {
      const guardado = await guardarRegistro(crearReporte(), false);

      expect(guardado.estado_sync).toBe('local');
      expect(guardado.id).toMatch(PATRON_UUID_V4);
      expect(await pendientes()).toBe(0);

      const locales = await listarRegistros({ estado: 'local' });
      expect(locales).toHaveLength(1);
      expect(locales[0].id).toBe(guardado.id);
    });

    it('con consentimiento=true guarda "pendiente" con UUID v4 distinto por registro y pendientes() lo cuenta', async () => {
      const r1 = await guardarRegistro(crearEvaluacionLugar(), true);
      const r2 = await guardarRegistro(crearTestSintomas(), true);
      const r3 = await guardarRegistro(crearReporte(), true);
      await guardarRegistro(crearReporte(), false);

      expect(r1.estado_sync).toBe('pendiente');
      expect(r2.estado_sync).toBe('pendiente');
      expect(r3.estado_sync).toBe('pendiente');

      for (const reg of [r1, r2, r3]) {
        expect(reg.id).toMatch(PATRON_UUID_V4);
      }
      expect(new Set([r1.id, r2.id, r3.id]).size).toBe(3);
      expect(await pendientes()).toBe(3);
    });
  });

  describe('enviarAhora', () => {
    it('divide en lotes de máximo 50 registros y limpia campos internos y extra antes de enviar', async () => {
      for (let i = 0; i < 120; i++) {
        await guardarRegistro(
          crearEvaluacionLugar({
            // Campos extra prohibidos por Contrato 4 (extra="forbid")
            nombre_persona: 'Dato Prohibido',
            telefono: '3001234567',
            respuestas: {
              zona: 'urbana',
              agua_almacenada: true,
              cortes_agua: false,
              llantas: false,
              basura: false,
              recipientes: false,
              vegetacion: false,
              lluvia_2s: 'normal',
              calor: 'igual',
              casos_cerca: false,
              campo_extra_respuestas: 'no-permitido',
            },
          }),
          true,
        );
      }

      expect(await pendientes()).toBe(120);

      vi.stubGlobal('navigator', { onLine: true });

      const tamanosLote: number[] = [];
      const payloadsEnviados: Array<Record<string, unknown>> = [];

      const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
        const cuerpo = JSON.parse(String(init?.body ?? '{}')) as {
          registros: Array<Record<string, unknown>>;
        };
        tamanosLote.push(cuerpo.registros.length);
        payloadsEnviados.push(...cuerpo.registros);

        return respuestaJson({
          aceptados: cuerpo.registros.map((r) => String(r.id)),
          rechazados: [],
        });
      });
      vi.stubGlobal('fetch', fetchMock);

      const resultado = await enviarAhora();

      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(tamanosLote).toEqual([50, 50, 20]);
      expect(resultado).toEqual({
        aceptados: 120,
        rechazados: 0,
        pendientes: 0,
      });
      expect(await pendientes()).toBe(0);

      for (const item of payloadsEnviados) {
        expect(item).not.toHaveProperty('estado_sync');
        expect(item).not.toHaveProperty('error_sync');
        expect(item).not.toHaveProperty('nombre_persona');
        expect(item).not.toHaveProperty('telefono');
        const respuestas = item.respuestas as Record<string, unknown>;
        expect(respuestas).not.toHaveProperty('campo_extra_respuestas');
      }
    });

    it('marca aceptados como "enviado" incluyendo respuestas idempotentes', async () => {
      const reg = await guardarRegistro(crearTestSintomas(), true);

      vi.stubGlobal('navigator', { onLine: true });
      const fetchMock = vi.fn(async () =>
        respuestaJson({
          aceptados: [reg.id],
          rechazados: [],
        }),
      );
      vi.stubGlobal('fetch', fetchMock);

      const res1 = await enviarAhora();
      expect(res1.aceptados).toBe(1);
      expect(res1.pendientes).toBe(0);

      const guardado = await mockDb.tests.get(reg.id);
      expect(guardado?.estado_sync).toBe('enviado');
      expect(guardado?.error_sync).toBeNull();

      // Si otro envío posterior (p. ej. tras reinicio con registro marcado nuevamente pendiente)
      // recibe el mismo ID en aceptados por idempotencia del backend, vuelve a quedar 'enviado'.
      await mockDb.tests.update(reg.id, { estado_sync: 'pendiente' });
      const res2 = await enviarAhora();
      expect(res2.aceptados).toBe(1);
      expect(res2.pendientes).toBe(0);
      expect((await mockDb.tests.get(reg.id))?.estado_sync).toBe('enviado');
    });

    it('marca rechazados como "error" guardando el motivo y no los vuelve a incluir en el siguiente envío', async () => {
      const aceptado = await guardarRegistro(crearReporte(), true);
      const rechazado = await guardarRegistro(
        crearReporte({ descripcion: 'x'.repeat(300) }),
        true,
      );

      vi.stubGlobal('navigator', { onLine: true });
      const fetchMock = vi.fn(async () =>
        respuestaJson({
          aceptados: [aceptado.id],
          rechazados: [
            {
              id: rechazado.id,
              motivo: 'descripcion supera 280 caracteres',
            },
          ],
        }),
      );
      vi.stubGlobal('fetch', fetchMock);

      const primerEnvio = await enviarAhora();
      expect(primerEnvio).toEqual({
        aceptados: 1,
        rechazados: 1,
        pendientes: 0,
      });

      const registroAceptado = await mockDb.reportes.get(aceptado.id);
      const registroRechazado = await mockDb.reportes.get(rechazado.id);
      expect(registroAceptado?.estado_sync).toBe('enviado');
      expect(registroRechazado?.estado_sync).toBe('error');
      expect(registroRechazado?.error_sync).toBe(
        'descripcion supera 280 caracteres',
      );
      expect(await pendientes()).toBe(0);

      // En un nuevo intento de sincronización no debe reenviar el registro en estado 'error'.
      fetchMock.mockClear();
      const segundoEnvio = await enviarAhora();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(segundoEnvio).toEqual({
        aceptados: 0,
        rechazados: 0,
        pendientes: 0,
      });
    });

    it('mantiene el estado "pendiente" ante fallo de red', async () => {
      const reg = await guardarRegistro(crearEvaluacionLugar(), true);
      expect(await pendientes()).toBe(1);

      vi.useFakeTimers();
      vi.stubGlobal('navigator', { onLine: true });
      const fetchMock = vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      });
      vi.stubGlobal('fetch', fetchMock);

      const resultado = await enviarAhora();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(resultado.aceptados).toBe(0);
      expect(resultado.rechazados).toBe(0);
      expect(resultado.pendientes).toBe(1);
      expect(resultado.error_red).toContain('Failed to fetch');

      const almacenado = await mockDb.evaluaciones.get(reg.id);
      expect(almacenado?.estado_sync).toBe('pendiente');
      expect(await pendientes()).toBe(1);
    });
  });

  describe('paqueteMunicipio', () => {
    it('usa caché sin llamar a fetch si actualizado_en tiene menos de 24 horas', async () => {
      const hace2Horas = new Date(
        Date.now() - 2 * 60 * 60 * 1000,
      ).toISOString();
      const paquete = crearPaqueteEjemplo({ version: '2026-W49' });

      await mockDb.paquetes.put({
        cod_divipola: '76001',
        version: paquete.version,
        actualizado_en: hace2Horas,
        json: paquete,
      });

      vi.stubGlobal('navigator', { onLine: true });
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const resultado = await paqueteMunicipio('76001');

      expect(fetchMock).not.toHaveBeenCalled();
      expect(resultado.origen).toBe('cache');
      expect(resultado.desactualizado).toBe(false);
      expect(resultado.paquete?.version).toBe('2026-W49');
    });

    it('refresca desde la red cuando el caché tiene más de 24 horas y hay conexión', async () => {
      const hace30Horas = new Date(
        Date.now() - 30 * 60 * 60 * 1000,
      ).toISOString();
      const paqueteViejo = crearPaqueteEjemplo({ version: '2026-W48' });
      const paqueteNuevo = crearPaqueteEjemplo({ version: '2026-W49' });

      await mockDb.paquetes.put({
        cod_divipola: '76001',
        version: paqueteViejo.version,
        actualizado_en: hace30Horas,
        json: paqueteViejo,
      });

      vi.stubGlobal('navigator', { onLine: true });
      const fetchMock = vi.fn(async () => respuestaJson(paqueteNuevo));
      vi.stubGlobal('fetch', fetchMock);

      const resultado = await paqueteMunicipio('76001');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/v1/municipios/76001/paquete'),
        expect.objectContaining({ method: 'GET' }),
      );
      expect(resultado.origen).toBe('red');
      expect(resultado.desactualizado).toBe(false);
      expect(resultado.paquete?.version).toBe('2026-W49');

      const enDb = await mockDb.paquetes.get('76001');
      expect(enDb?.version).toBe('2026-W49');
    });

    it('marca desactualizado=true si generado_en tiene más de 14 días', async () => {
      const hace20Dias = new Date(
        Date.now() - 20 * 24 * 60 * 60 * 1000,
      ).toISOString();
      const paqueteAntiguo = crearPaqueteEjemplo({
        cod_divipola: '05001',
        nombre: 'MEDELLÍN',
        departamento: 'ANTIOQUIA',
        generado_en: hace20Dias,
      });

      await mockDb.paquetes.put({
        cod_divipola: '05001',
        version: paqueteAntiguo.version,
        actualizado_en: new Date().toISOString(),
        json: paqueteAntiguo,
      });

      const resultado = await paqueteMunicipio('05001');

      expect(resultado.origen).toBe('cache');
      expect(resultado.desactualizado).toBe(true);
      expect(resultado.paquete?.cod_divipola).toBe('05001');
    });

    it('cae a caché si no hay red o si falla la petición, aunque tenga más de 24 horas', async () => {
      const hace48Horas = new Date(
        Date.now() - 48 * 60 * 60 * 1000,
      ).toISOString();
      const paqueteCache = crearPaqueteEjemplo({ version: '2026-W47' });

      await mockDb.paquetes.put({
        cod_divipola: '76001',
        version: paqueteCache.version,
        actualizado_en: hace48Horas,
        json: paqueteCache,
      });

      // Caso 1: sin conexión (navigator.onLine = false)
      vi.stubGlobal('navigator', { onLine: false });
      const fetchOffline = vi.fn();
      vi.stubGlobal('fetch', fetchOffline);

      const resSinRed = await paqueteMunicipio('76001');
      expect(fetchOffline).not.toHaveBeenCalled();
      expect(resSinRed.origen).toBe('cache');
      expect(resSinRed.paquete?.version).toBe('2026-W47');

      // Caso 2: navigator.onLine = true pero fetch falla
      vi.stubGlobal('navigator', { onLine: true });
      const fetchFalla = vi.fn(async () => {
        throw new Error('Network down');
      });
      vi.stubGlobal('fetch', fetchFalla);

      const resFallback = await paqueteMunicipio('76001');
      expect(fetchFalla).toHaveBeenCalledTimes(1);
      expect(resFallback.origen).toBe('cache');
      expect(resFallback.paquete?.version).toBe('2026-W47');

      // Caso 3: sin caché ni red
      vi.stubGlobal('navigator', { onLine: false });
      const resVacio = await paqueteMunicipio('11001');
      expect(resVacio).toEqual({
        paquete: null,
        origen: 'sin_datos',
        desactualizado: false,
      });
    });
  });

  describe('borrarMisDatos', () => {
    it('vacía todos los registros locales y paquetes y deja pendientes() en 0', async () => {
      await guardarRegistro(crearEvaluacionLugar(), true);
      await guardarRegistro(crearTestSintomas(), true);
      await guardarRegistro(crearReporte(), false);
      await mockDb.paquetes.put({
        cod_divipola: '76001',
        version: '2026-W49',
        actualizado_en: new Date().toISOString(),
        json: crearPaqueteEjemplo(),
      });

      expect(await pendientes()).toBe(2);
      expect(await listarRegistros()).toHaveLength(3);
      expect(await mockDb.paquetes.toArray()).toHaveLength(1);

      await borrarMisDatos();

      expect(await pendientes()).toBe(0);
      expect(await listarRegistros()).toEqual([]);
      expect(await mockDb.paquetes.toArray()).toEqual([]);
    });
  });
});
