// Cuestionario del lugar: respuestas + paquete del municipio → Modelo A → reglas de entorno → precauciones.
// Debe dar lo mismo que backend/app/features/evaluacion/logica.py (evaluar_lugar) cuando no hay clima real.
import reglas from './data/reglas_ops.json';
import { cargarModelo, type MetaModelo } from './modelos';
import { seleccionarPrecauciones } from './precauciones';
import { VERSION_REGLAS } from './sintomas';
import type { Factor, NivelRiesgo, PaqueteMunicipio, RespuestasLugar, ResultadoLugar } from './tipos';

const L = reglas.lugar;
const NIVELES: NivelRiesgo[] = ['bajo', 'medio', 'alto'];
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

/** Todo lo que puede pedir el Modelo A; el modelo toma las de su JSON en su orden (faltantes = NaN). */
export function variablesModeloA(
  r: RespuestasLugar,
  paquete: PaqueteMunicipio,
  semana: number,
): Record<string, number | null> {
  const f = paquete.variables_fijas;
  const lluvia = L.lluvia_percentil[r.lluvia_2s];
  const v: Record<string, number | null> = {
    altitud_m: f.altitud_m ?? null,
    // pct_urbano viene null hasta tener el DANE: sin internet se usa la respuesta urbano / rural.
    pct_urbano: f.pct_urbano ?? L.pct_urbano_por_zona[r.zona],
    anios_con_brote_5: f.anios_con_brote_5 ?? null,
    casos_hist_semana: f.casos_hist_semana?.[String(semana)] ?? null,
    temp_normal: f.temp_normal?.[String(semana)] ?? null,
    oni_anom: paquete.oni?.valor ?? null,
    oni: paquete.oni?.valor ?? null,
    sem_sin: Math.sin((2 * Math.PI * semana) / 52),
    sem_cos: Math.cos((2 * Math.PI * semana) / 52),
    lluvia_2s_pct: lluvia,
    lluvia_4s_pct: lluvia,
    temp_2s_pct: L.calor_percentil[r.calor],
  };
  for (const k of L.factores_entorno) {
    const x = r[k as Entorno & keyof RespuestasLugar];
    v[k] = x === 'si' ? 1 : x === 'no' ? 0 : null;
  }
  return v;
}

/** Hasta 3 factores: los de clima y antecedentes que más se alejan de lo normal (× importancia), luego el entorno. */
export function factores(
  r: RespuestasLugar,
  v: Record<string, number | null>,
  meta?: Pick<MetaModelo, 'importancias'>,
): Factor[] {
  const imp = meta?.importancias ?? {};
  const peso = (...vars: string[]) => Math.max(0.1, ...vars.map((x) => imp[x] ?? 0));
  const t = reglas.textos_factores as Record<string, string>;
  const candidatos: { variable: string; puntaje: number }[] = [];
  const lluvia = v.lluvia_2s_pct ?? 0;
  if (lluvia >= 60) candidatos.push({ variable: 'lluvia', puntaje: ((lluvia - 50) / 50) * peso('lluvia_2s_pct', 'lluvia_4s_pct') });
  const calor = v.temp_2s_pct ?? 0;
  if (calor >= 75) candidatos.push({ variable: 'calor', puntaje: ((calor - 50) / 50) * peso('temp_2s_pct') });
  const anios = v.anios_con_brote_5 ?? 0;
  if (anios >= 2) candidatos.push({ variable: 'antecedentes', puntaje: (anios / 5) * peso('anios_con_brote_5') });
  candidatos.sort((a, b) => b.puntaje - a.puntaje);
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
  const v = variablesModeloA(r, paquete, semana);
  const probabilidad = Math.round((await modelo.probabilidad(v)) * 10000) / 10000;

  const u = { ...L.umbrales_defecto, ...modelo.meta.umbrales };
  const i0 = probabilidad >= u.alto ? 2 : probabilidad >= u.medio ? 1 : 0;

  const ajustes: string[] = [];
  if (contarFactoresEntorno(r) >= L.minimo_factores_entorno) ajustes.push('entorno_3_factores');
  if (r.casos_cerca === 'si') ajustes.push('casos_cerca');
  const nivel = NIVELES[Math.min(2, i0 + ajustes.length)]; // cada regla sube un escalón; es regla, no IA

  const brotes = Math.round(probabilidad * 10);
  return {
    probabilidad,
    nivel_modelo: NIVELES[i0],
    nivel,
    frecuencia: { brotes, de_cada: 10, texto: `${brotes} de cada 10 semanas parecidas terminaron en brote` },
    factores: factores(r, v, modelo.meta),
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
