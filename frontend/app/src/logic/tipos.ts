// Tipos compartidos de la lógica de la app (contrato 6, docs/contratos.md).
// Las pantallas importan desde `src/logic` (index.ts), nunca desde archivos internos.

export type Respuesta3 = 'si' | 'no' | 'no_se';
export type NivelRiesgo = 'bajo' | 'medio' | 'alto';
export type NivelSintomas = 'urgencias' | 'consulta_hoy' | 'consulta_vigila';
export type RangoEdad = '<1' | '1-4' | '5-14' | '15-44' | '45-64' | '65+';

/** Mismos ids que la API (`POST /v1/sintomas/evaluar`, campo `alarma`). */
export type IdSignoAlarma =
  | 'dolor_abdominal_intenso'
  | 'vomito_persistente'
  | 'sangrado'
  | 'somnolencia'
  | 'mareo_al_pararse'
  | 'dificultad_respirar';

/** Los 7 síntomas que entran al Modelo B (nombres SIVIGILA, contrato 1). */
export type IdSintoma = 'fiebre' | 'cefalea' | 'dolrretroo' | 'malgias' | 'artralgia' | 'erupcionr' | 'diarrea';

export interface RespuestasSintomas {
  alarma: Record<IdSignoAlarma, Respuesta3>;
  sintomas: Record<IdSintoma, Respuesta3>;
  /** Días desde que empezaron los síntomas (0–30). null = "no sé". */
  dias_enfermedad: number | null;
  /** Edad en años; 6 meses = 0.5. null = "no sé". */
  edad: number | null;
  sexo: 'f' | 'm' | 'no_se';
  /** Solo se pregunta si sexo = 'f'. "no sé" cuenta como sí (nunca baja el nivel). */
  embarazo: Respuesta3;
}

export interface RespuestasLugar {
  cod_divipola: string; // 5 dígitos, como texto
  zona: 'urbana' | 'rural';
  agua_almacenada: Respuesta3;
  cortes_agua: Respuesta3;
  llantas: Respuesta3;
  basura: Respuesta3;
  recipientes: Respuesta3;
  vegetacion: Respuesta3;
  lluvia_2s: 'nada' | 'poca' | 'normal' | 'mucha';
  calor: 'menos' | 'igual' | 'mas';
  casos_cerca: Respuesta3;
}

export interface Precaucion {
  id: string;
  texto: string;
  nivel_minimo: NivelRiesgo;
  prioridad: number;
  fuente: string;
}

export interface Factor {
  variable: string;
  texto: string;
}

export interface ResultadoSintomas {
  nivel: NivelSintomas;
  signo_alarma: boolean;
  /** Ids de los signos de alarma respondidos "sí" o "no sé". */
  signos_activados: IdSignoAlarma[];
  recomienda_prueba: boolean;
  /** null cuando hubo signo de alarma (no se consulta el modelo). */
  probabilidad: number | null;
  ajuste_regla: 'embarazo' | 'menor_1' | 'mayor_65' | null;
  /** Textos en orden de aparición. Siempre incluye no diagnóstico y no AINES. */
  mensajes: string[];
  rango_edad: RangoEdad | null;
  version_modelo: string;
  version_reglas: string;
}

export interface ResultadoLugar {
  /** 0–1, salida del Modelo A. null si el paquete no permite calcularla. */
  probabilidad: number;
  nivel_modelo: NivelRiesgo;
  nivel: NivelRiesgo;
  /**
   * `texto`: comparación honesta con semanas que antes terminaron en brote (ver COMPARACION en lugar.ts).
   * `brotes` y `de_cada` se conservan por el contrato, pero NO se muestran: la probabilidad del modelo
   * (submuestreo 1:1) no es una frecuencia real.
   */
  frecuencia: { brotes: number; de_cada: 10; texto: string };
  /** Hasta 3. */
  factores: Factor[];
  /** Ids de las reglas que subieron el nivel: 'entorno_3_factores', 'casos_cerca'. */
  ajustes_reglas: string[];
  /** Explicación en texto de cada ajuste, para mostrarla como regla y no como IA. */
  explicacion_ajustes: string[];
  precauciones: Precaucion[];
  mensajes: string[];
  semana_epi: number;
  /** ISO, fecha del paquete del municipio usado. */
  fecha_dato: string;
  version_modelo: string;
  version_reglas: string;
}

/** Paquete del municipio (contrato 2). Solo los campos que usa la lógica. */
/**
 * Datos del municipio que pide el Modelo A real (contrato 1), con la misma forma que
 * `ml/export/paquetes_municipios.json` de Carol. Claves de semana "1".."53" y de mes "1".."12".
 */
export interface DatosModeloA {
  elevacion: number | null;
  irca_prev: number | null;
  oni_ultimo?: number | null;
  log_casos_hist_semana: Record<string, number>;
  log_casos_hist_anual: number | null;
  normales_semana: Record<string, { lluvia_4s: number; temp: number; hum: number }>;
  percentiles_mes: Record<string, {
    lluvia_2s: Record<'p10' | 'p35' | 'p60' | 'p90', number>;
    lluvia_4s: Record<'p10' | 'p35' | 'p60' | 'p90', number>;
    temp_2s: Record<'p25' | 'p50' | 'p75', number>;
    hum_2s?: Record<'p25' | 'p50' | 'p75', number>;
  }>;
}

export interface PaqueteMunicipio {
  cod_divipola: string;
  nombre: string;
  departamento: string;
  version: string;
  generado_en: string;
  lat: number;
  lon: number;
  variables_fijas: {
    altitud_m: number | null;
    pct_urbano: number | null;
    anios_con_brote_5: number | null;
    casos_hist_semana: Record<string, number>;
    temp_normal?: Record<string, number>;
  };
  percentiles_clima?: unknown;
  /** Propuesta (por acordar con José David): bloque para el Modelo A real. Sin él, lo que falte va en NaN. */
  modelo_a?: DatosModeloA | null;
  oni: { valor: number; trimestre: string; anio: number } | null;
  prediccion_vigente: unknown | null;
  centros: unknown[];
  version_precauciones?: string;
}

export class ModeloNoDisponible extends Error {
  constructor(modelo: string, causa?: unknown) {
    super(`No se pudo cargar el modelo ${modelo}`);
    this.name = 'ModeloNoDisponible';
    if (causa) (this as { cause?: unknown }).cause = causa;
  }
}
