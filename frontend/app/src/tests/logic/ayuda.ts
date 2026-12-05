// Utilidades de prueba: leer los modelos del disco en lugar de fetch.
import fs from 'node:fs';
import path from 'node:path';
import { configurarFuente } from '../../logic';
import type { DatosModeloA, PaqueteMunicipio, RespuestasLugar, RespuestasSintomas } from '../../logic';
import modeloA76834 from './fixtures/modelo_a_76834.json';

export const DIR_MODELOS = path.resolve(__dirname, '../../../public/modelos');

export function usarModelosDelDisco(dir = DIR_MODELOS): void {
  configurarFuente({
    json: async (a) => JSON.parse(fs.readFileSync(path.join(dir, a), 'utf-8')),
    binario: async (a) => new Uint8Array(fs.readFileSync(path.join(dir, a))),
  });
}

export function usarModelosRotos(): void {
  configurarFuente({
    json: async () => { throw new Error('sin internet'); },
    binario: async () => { throw new Error('sin internet'); },
  });
}

export const sintomasBase = (): RespuestasSintomas => ({
  alarma: {
    dolor_abdominal_intenso: 'no', vomito_persistente: 'no', sangrado: 'no',
    somnolencia: 'no', mareo_al_pararse: 'no', dificultad_respirar: 'no',
  },
  sintomas: {
    fiebre: 'si', cefalea: 'si', dolrretroo: 'no', malgias: 'si',
    artralgia: 'no', erupcionr: 'no', diarrea: 'no',
  },
  dias_enfermedad: 2,
  edad: 30,
  sexo: 'm',
  embarazo: 'no',
});

export const lugarBase = (): RespuestasLugar => ({
  cod_divipola: '76834', zona: 'urbana',
  agua_almacenada: 'no', cortes_agua: 'no', llantas: 'no', basura: 'no', recipientes: 'no', vegetacion: 'no',
  lluvia_2s: 'normal', calor: 'igual', casos_cerca: 'no',
});

export const paqueteDemo = (): PaqueteMunicipio => ({
  cod_divipola: '76834', nombre: 'TULUÁ', departamento: 'VALLE DEL CAUCA', version: '2026-W49',
  generado_en: '2026-12-04T22:00:00-05:00', lat: 4.08, lon: -76.19,
  variables_fijas: { altitud_m: 960, pct_urbano: null, anios_con_brote_5: 3,
    casos_hist_semana: { '48': 14.2, '49': 15.0 } },
  oni: { valor: 2.73, trimestre: 'SON', anio: 2026 },
  prediccion_vigente: null, centros: [],
  // Datos reales de Tuluá en ml/export/paquetes_municipios.json (Carol).
  modelo_a: modeloA76834['76834'] as unknown as DatosModeloA,
});

/** Un caso de casos_prueba_*.json: vector en el orden de `variables` y probabilidad esperada. */
export interface CasoPrueba { entrada: (number | null)[]; probabilidad: number }

/**
 * Lee casos_prueba_*.json en cualquiera de los dos formatos:
 * `{ entrada, probabilidad }` (ONNX falsos) o `{ x, p_esperada }` (export de Carol en Colab).
 */
export function leerCasos(archivo: string): CasoPrueba[] {
  const crudo = JSON.parse(fs.readFileSync(archivo, 'utf-8')) as Record<string, unknown>[];
  return crudo.map((c, i) => {
    const entrada = (c.entrada ?? c.x) as (number | null)[] | undefined;
    const probabilidad = (c.probabilidad ?? c.p_esperada) as number | undefined;
    if (!Array.isArray(entrada) || typeof probabilidad !== 'number') {
      throw new Error(`${path.basename(archivo)}, caso ${i}: formato desconocido (${Object.keys(c).join(', ')})`);
    }
    return { entrada, probabilidad };
  });
}
