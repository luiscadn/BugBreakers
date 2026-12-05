/**
 * Implementaciones simuladas en memoria del módulo offline (Contrato 6)
 * para desarrollo y pruebas de pantallas mientras se integran los módulos reales.
 */

import type {
  CentroConDistancia,
  FiltroRegistros,
  PaqueteMunicipio,
  PaqueteResultado,
  RegistroLocal,
  RegistroNuevo,
  ResultadoSync,
  UbicacionResultado,
} from './types';

export type * from './types';

let registrosMemoria: RegistroLocal[] = [];

const PAQUETE_CALI_MOCK: PaqueteMunicipio = {
  cod_divipola: '76001',
  nombre: 'CALI',
  departamento: 'VALLE DEL CAUCA',
  version: '2026-W49',
  generado_en: new Date().toISOString(),
  lat: 3.4372,
  lon: -76.5225,
  variables_fijas: {
    altitud_m: 1009,
    pct_urbano: null,
    anios_con_brote_5: 3,
    casos_hist_semana: { '48': 42.5, '49': 46.2, '50': 48.0 },
    temp_normal: { '48': 24.1, '49': 24.3, '50': 24.4 },
  },
  percentiles_clima: {
    mes: {
      '12': {
        lluvia_2s: { p10: 12.0, p35: 28.0, p60: 45.0, p90: 90.0 },
        lluvia_4s: { p10: 30.0, p35: 62.0, p60: 98.0, p90: 175.0 },
        temp_2s: { p25: 23.4, p50: 24.1, p75: 24.9 },
        humedad_2s: { p25: 73.0, p50: 78.5, p75: 84.0 },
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
    version_modelo: 'mock-0.1.0',
    emitida_en: new Date().toISOString(),
  },
  centros: [
    {
      id: '760010012301',
      nombre: 'Hospital Universitario del Valle (Simulado)',
      direccion: 'Calle 5 # 36-08',
      telefono: '6026206000',
      lat: 3.4294,
      lon: -76.5444,
      tipo: 'IPS pública',
      tiene_urgencias: true,
    },
    {
      id: '760010012302',
      nombre: 'Hospital Joaquín Paz Borrero (Simulado)',
      direccion: 'Calle 72U # 28-00',
      telefono: null,
      lat: 3.4268,
      lon: -76.4892,
      tipo: 'IPS pública',
      tiene_urgencias: true,
    },
    {
      id: '760010012303',
      nombre: 'IPS Siloé (Simulado)',
      direccion: 'Carrera 52 # 1-00',
      telefono: null,
      lat: 3.4165,
      lon: -76.5571,
      tipo: 'IPS pública',
      tiene_urgencias: false,
    },
  ],
  version_precauciones: '1.0.0',
};

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export async function guardarRegistro(
  registro: RegistroNuevo,
  consentimiento: boolean
): Promise<RegistroLocal> {
  const nuevo: RegistroLocal = {
    ...registro,
    id: crypto.randomUUID().toLowerCase(),
    creado_en: new Date().toISOString(),
    estado_sync: consentimiento ? 'pendiente' : 'local',
    error_sync: null,
  };
  registrosMemoria = [nuevo, ...registrosMemoria];
  return nuevo;
}

export async function pendientes(): Promise<number> {
  return registrosMemoria.filter((r) => r.estado_sync === 'pendiente').length;
}

export async function listarRegistros(
  filtro?: FiltroRegistros
): Promise<RegistroLocal[]> {
  return registrosMemoria
    .filter((r) => {
      if (filtro?.estado && r.estado_sync !== filtro.estado) return false;
      if (filtro?.tipo && r.tipo !== filtro.tipo) return false;
      return true;
    })
    .slice()
    .sort((a, b) => b.creado_en.localeCompare(a.creado_en));
}

export async function enviarAhora(): Promise<ResultadoSync> {
  let aceptados = 0;
  registrosMemoria = registrosMemoria.map((r) => {
    if (r.estado_sync !== 'pendiente') return r;
    aceptados += 1;
    return { ...r, estado_sync: 'enviado', error_sync: null };
  });
  return {
    aceptados,
    rechazados: 0,
    pendientes: 0,
  };
}

export async function ubicacionActual(): Promise<UbicacionResultado> {
  return {
    lat: 3.4372,
    lon: -76.5225,
    cod_divipola: '76001',
    nombre_municipio: 'CALI',
    celda_geo: '3.44,-76.52',
    fuente: 'gps',
  };
}

export async function paqueteMunicipio(
  cod_divipola: string
): Promise<PaqueteResultado> {
  if (!/^\d{5}$/.test(cod_divipola)) {
    return { paquete: null, origen: 'sin_datos', desactualizado: false };
  }
  const paquete: PaqueteMunicipio =
    cod_divipola === PAQUETE_CALI_MOCK.cod_divipola
      ? PAQUETE_CALI_MOCK
      : {
          ...PAQUETE_CALI_MOCK,
          cod_divipola,
          nombre: `MUNICIPIO ${cod_divipola} (SIMULADO)`,
          departamento: 'SIMULADO',
        };
  return {
    paquete,
    origen: 'cache',
    desactualizado: false,
  };
}

export function centrosOrdenados(
  centros: PaqueteMunicipio['centros'],
  coords?: { lat: number; lon: number } | null
): CentroConDistancia[] {
  const conDistancia: CentroConDistancia[] = centros.map((centro) => {
    const distancia_km =
      coords && centro.lat !== null && centro.lon !== null
        ? haversineKm(coords.lat, coords.lon, centro.lat, centro.lon)
        : null;
    return { ...centro, distancia_km };
  });

  return conDistancia.sort((a, b) => {
    if (a.distancia_km === null && b.distancia_km === null) return 0;
    if (a.distancia_km === null) return 1;
    if (b.distancia_km === null) return -1;
    return a.distancia_km - b.distancia_km;
  });
}

export async function borrarMisDatos(): Promise<void> {
  registrosMemoria = [];
}
