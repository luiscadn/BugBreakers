// Cuestionario del lugar: respuestas + paquete del municipio → Modelo A → reglas de entorno → precauciones.
// Las 12 variables del Modelo A siguen el contrato 1; la API (logica.py) debe armarlas igual.
import reglas from './data/reglas_ops.json';
import { cargarModelo, type MetaModelo } from './modelos';
import { seleccionarPrecauciones } from './precauciones';
import { nivelComparado } from './riesgoComparado';
import { VERSION_REGLAS } from './sintomas';
import type { Factor, NivelRiesgo, PaqueteMunicipio, RespuestasLugar, ResultadoLugar } from './tipos';

const L = reglas.lugar;
const NIVELES: NivelRiesgo[] = ['bajo', 'medio', 'alto'];

/**
 * Lo que se le dice a la persona sobre el nivel. NO es una frecuencia: el Modelo A se entrenó con submuestreo
 * 1:1, así que su probabilidad no equivale a "X de cada 10 semanas". Se dice lo que el modelo sí hace:
 * comparar las condiciones de esta semana con las de semanas que antes terminaron en brote.
 */
export const COMPARACION: Record<NivelRiesgo, string> = {
  alto: 'Con lo que respondiste, tu zona queda en el tercio de más riesgo frente a los municipios del país esta semana',
  medio: 'Con lo que respondiste, tu zona queda en el tercio del medio frente a los municipios del país esta semana',
  bajo: 'Con lo que respondiste, tu zona queda en el tercio de menos riesgo frente a los municipios del país esta semana. Bajo no es cero: las precauciones siguen sirviendo',
};
type Entorno = (typeof L.factores_entorno)[number];

/** Semana epidemiológica del INS (empieza en domingo; la semana 1 tiene al menos 4 días del año). */
export function semanaEpi(fecha: Date): { anio: number; semana: number } {
  const dia = Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const inicio = (anio: number) => {
    const ene1 = Date.UTC(anio, 0, 1);
    const d = new Date(ene1).getUTCDay(); // 0 = domingo
    return ene1 + (d <= 3 ? -d : 7 - d) * 86_400_000;
  };
  let anio = fecha.getFullYear();
  if (dia >= inicio(anio + 1)) anio += 1;
  else if (dia < inicio(anio)) anio -= 1;
  return { anio, semana: Math.floor((dia - inicio(anio)) / (7 * 86_400_000)) + 1 };
}

export function contarFactoresEntorno(r: Partial<RespuestasLugar>): number {
  return L.factores_entorno.filter((k) => r[k as Entorno & keyof RespuestasLugar] === 'si').length;
}

const ln1p = (x: number | null | undefined): number | null => (x === null || x === undefined ? null : Math.log1p(x));
const resta = (a: number | null | undefined, b: number | null | undefined): number | null =>
  a === null || a === undefined || b === null || b === undefined ? null : a - b;

/**
 * Las 12 variables del Modelo A real (contrato 1), con los nombres de `variables` de modelo_riesgo.json.
 * Lee el bloque `paquete.modelo_a` (forma de ml/export/paquetes_municipios.json). Si no viene, usa lo que
 * trae el paquete actual de la API (altitud, casos históricos, ONI) y el resto queda en null → NaN.
 * `semana` es la semana epidemiológica y `mes` el mes calendario (1–12) de la fecha de la consulta.
 */
export function variablesModeloA(
  r: RespuestasLugar,
  paquete: PaqueteMunicipio,
  semana: number,
  mes: number,
): Record<string, number | null> {
  const a = paquete.modelo_a ?? null;
  const f = paquete.variables_fijas;
  const pm = a?.percentiles_mes?.[String(mes)];
  const normal = a?.normales_semana?.[String(semana)];
  const pLluvia = `p${L.lluvia_percentil[r.lluvia_2s]}` as 'p10' | 'p35' | 'p60' | 'p90';
  const pCalor = `p${L.calor_percentil[r.calor]}` as 'p25' | 'p50' | 'p75';

  const lluvia_4s = pm?.lluvia_4s?.[pLluvia] ?? null;
  return {
    sem_sin: Math.sin((2 * Math.PI * semana) / 52),
    sem_cos: Math.cos((2 * Math.PI * semana) / 52),
    lluvia_2s: pm?.lluvia_2s?.[pLluvia] ?? null,
    lluvia_4s,
    lluvia_anom_4s: resta(lluvia_4s, normal?.lluvia_4s),
    temp_anom_2s: resta(pm?.temp_2s?.[pCalor], normal?.temp),
    // El cuestionario no pregunta humedad: se asume normal (contrato 1). Sin normales, NaN.
    hum_anom_2s: normal ? 0 : null,
    elevacion: a?.elevacion ?? f?.altitud_m ?? null,
    log_casos_hist_semana: a?.log_casos_hist_semana?.[String(semana)] ?? ln1p(f?.casos_hist_semana?.[String(semana)]),
    log_casos_hist_anual: a?.log_casos_hist_anual ?? null,
    // El ONI del paquete de la API es el más reciente; el de Carol, respaldo.
    oni: paquete.oni?.valor ?? a?.oni_ultimo ?? null,
    irca_prev: a?.irca_prev ?? null,
  };
}

/**
 * Hasta 3 factores en lenguaje simple. Clima y antecedentes salen de las respuestas y del municipio
 * (no de la caja negra del modelo), ordenados por cuánto se alejan de lo normal × importancia del JSON.
 * Después van los factores del entorno que la persona marcó.
 */
export function factores(
  r: RespuestasLugar,
  paquete: PaqueteMunicipio,
  meta?: Pick<MetaModelo, 'importancias' | 'importancia'>,
): Factor[] {
  const imp = (meta?.importancias ?? meta?.importancia ?? {}) as Record<string, number>;
  const peso = (...vars: string[]) => Math.max(0.1, ...vars.map((x) => Math.abs(imp[x] ?? 0)));
  const t = reglas.textos_factores as Record<string, string>;
  const candidatos: { variable: string; puntaje: number }[] = [];
  if (r.lluvia_2s === 'mucha') {
    candidatos.push({ variable: 'lluvia', puntaje: 0.8 * peso('lluvia_2s', 'lluvia_4s', 'lluvia_anom_4s') });
  }
  if (r.calor === 'mas') candidatos.push({ variable: 'calor', puntaje: 0.5 * peso('temp_anom_2s') });
  const anios = paquete.variables_fijas?.anios_con_brote_5 ?? 0;
  if (anios >= 2) {
    candidatos.push({ variable: 'antecedentes', puntaje: (anios / 5) * peso('log_casos_hist_semana', 'log_casos_hist_anual') });
  }
  candidatos.sort((x, y) => y.puntaje - x.puntaje);
  const entorno = L.factores_entorno.filter((k) => r[k as Entorno & keyof RespuestasLugar] === 'si');
  return [...candidatos.map((c) => c.variable), ...entorno]
    .slice(0, 3)
    .map((variable) => ({ variable, texto: t[variable] }));
}

export async function evaluarLugar(
  r: RespuestasLugar,
  paquete: PaqueteMunicipio,
  fecha: Date = new Date(),
): Promise<ResultadoLugar> {
  const { semana } = semanaEpi(fecha);
  const modelo = await cargarModelo('riesgo'); // lanza ModeloNoDisponible: la pantalla muestra el aviso
  const v = variablesModeloA(r, paquete, semana, fecha.getMonth() + 1);
  const probabilidad = Math.round((await modelo.probabilidad(v)) * 10000) / 10000;

  // Riesgo comparado (riesgoComparado.ts): los umbrales absolutos del modelo base marcaban casi todo como alto.
  const i0 = NIVELES.indexOf(nivelComparado(probabilidad, paquete.variables_fijas?.altitud_m));

  const ajustes: string[] = [];
  if (contarFactoresEntorno(r) >= L.minimo_factores_entorno) ajustes.push('entorno_3_factores');
  if (r.casos_cerca === 'si') ajustes.push('casos_cerca');
  const nivel = NIVELES[Math.min(2, i0 + ajustes.length)]; // cada regla sube un escalón; es regla, no IA

  const brotes = Math.round(probabilidad * 10);
  return {
    probabilidad,
    nivel_modelo: NIVELES[i0],
    nivel,
    frecuencia: { brotes, de_cada: 10, texto: COMPARACION[nivel] },
    factores: factores(r, paquete, modelo.meta),
    ajustes_reglas: ajustes,
    explicacion_ajustes: ajustes.map((id) => L.ajustes.find((a) => a.id === id)!.explicacion),
    precauciones: seleccionarPrecauciones(nivel, r, { num_factores_entorno: contarFactoresEntorno(r) }),
    mensajes: [reglas.mensajes.riesgo_no_oficial],
    semana_epi: semana,
    fecha_dato: paquete.generado_en,
    version_modelo: modelo.meta.version,
    version_reglas: VERSION_REGLAS,
  };
}
