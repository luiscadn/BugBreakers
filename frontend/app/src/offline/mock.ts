// SIMULADO: mismas firmas que src/offline/index.ts de Luis (contrato 6). Borrar cuando esté lo real.
import type { PaqueteMunicipio } from '../logic';

export async function paqueteMunicipio(cod: string): Promise<PaqueteMunicipio | null> {
  return {
    cod_divipola: cod, nombre: 'TULUÁ (simulado)', departamento: 'VALLE DEL CAUCA', version: '2026-W49',
    generado_en: '2026-12-04T22:00:00-05:00', lat: 4.08, lon: -76.19,
    variables_fijas: { altitud_m: 960, pct_urbano: null, anios_con_brote_5: 3, casos_hist_semana: { '48': 14.2, '49': 15 } },
    oni: { valor: 2.73, trimestre: 'SON', anio: 2026 }, prediccion_vigente: null, centros: [],
  };
}

export async function ubicacionActual() {
  return { lat: 4.08, lon: -76.19, cod_divipola: '76834', celda_geo: '4.08,-76.19' };
}

export async function pendientes(): Promise<number> {
  return 0;
}
