/**
 * Tipos e interfaces del módulo offline (Contratos 2, 4 y 6 de docs/contratos.md).
 * Alineados con backend/app/features/sync/router.py y backend/app/features/evaluacion/router.py.
 */

export type EstadoSync = 'local' | 'pendiente' | 'enviado' | 'error';

export type TipoRegistro = 'evaluacion_lugar' | 'test_sintomas' | 'reporte';

export type ZonaLugar = 'urbana' | 'rural';
export type NivelLluvia = 'nada' | 'poca' | 'normal' | 'mucha';
export type NivelCalor = 'menos' | 'igual' | 'mas';
export type NivelLugar = 'bajo' | 'medio' | 'alto';

export type RespuestaSintoma = 'si' | 'no' | 'no_se';
export type RangoEdad = '<1' | '1-4' | '5-14' | '15-44' | '45-64' | '65+';
export type NivelSintomas = 'urgencias' | 'consulta_hoy' | 'consulta_vigila';
export type TipoReporte = 'casos_en_zona' | 'criadero' | 'fumigacion_pendiente';

export interface RespuestasLugarSync {
  zona: ZonaLugar | null;
  agua_almacenada: boolean;
  cortes_agua: boolean;
  llantas: boolean;
  basura: boolean;
  recipientes: boolean;
  vegetacion: boolean;
  lluvia_2s: NivelLluvia | null;
  calor: NivelCalor | null;
  casos_cerca: boolean;
}

export interface RegistroNuevo {
  tipo: TipoRegistro;
  cod_divipola: string;
  celda_geo: string | null; // "lat,lon" con 2 decimales (.toFixed(2)) o null si no hubo GPS
  // Campos específicos según tipo (ver Contrato 4)
  [clave: string]: unknown;
}

export interface RegistroLocal extends RegistroNuevo {
  id: string; // UUID v4 en minúsculas generado con crypto.randomUUID()
  creado_en: string; // ISO 8601 con zona horaria
  estado_sync: EstadoSync;
  error_sync?: string | null; // Motivo si el backend lo devolvió en rechazados
}

export interface RegistroSyncBase {
  id: string;
  creado_en: string;
  cod_divipola: string;
  celda_geo: string | null;
}

export interface RegistroEvaluacionLugarSync extends RegistroSyncBase {
  tipo: 'evaluacion_lugar';
  respuestas: RespuestasLugarSync;
  probabilidad: number | null;
  nivel: NivelLugar;
  version_modelo: string | null;
  version_reglas: string | null;
}

export interface RegistroTestSintomasSync extends RegistroSyncBase {
  tipo: 'test_sintomas';
  rango_edad: RangoEdad;
  sintomas: Record<string, RespuestaSintoma>;
  dias_enfermedad: number | null;
  signo_alarma: boolean;
  recomienda_prueba: boolean;
  nivel: NivelSintomas;
  probabilidad: number | null;
  version_modelo: string | null;
  version_reglas: string | null;
}

export interface RegistroReporteSync extends RegistroSyncBase {
  tipo: 'reporte';
  tipo_reporte: TipoReporte;
  descripcion: string | null;
}

export type RegistroSyncPayload =
  | RegistroEvaluacionLugarSync
  | RegistroTestSintomasSync
  | RegistroReporteSync;

export interface LoteSyncPayload {
  registros: RegistroSyncPayload[];
}

export interface RegistroRechazado {
  id: string | null;
  motivo: string;
}

export interface LoteSyncRespuesta {
  aceptados: string[];
  rechazados: RegistroRechazado[];
}

export interface ResultadoSync {
  aceptados: number;
  rechazados: number;
  pendientes: number;
  error_red?: string;
}

export interface UbicacionResultado {
  lat: number | null;
  lon: number | null;
  cod_divipola: string | null;
  nombre_municipio: string | null;
  celda_geo: string | null; // "lat,lon" redondeado a 2 decimales (~1 km)
  fuente: 'gps' | 'manual' | 'sin_ubicacion';
}

export interface PercentilesLluvia {
  p10: number;
  p35: number;
  p60: number;
  p90: number;
}

export interface PercentilesRangoMedio {
  p25: number;
  p50: number;
  p75: number;
}

export interface PercentilesClimaMes {
  lluvia_2s: PercentilesLluvia;
  lluvia_4s: PercentilesLluvia;
  temp_2s: PercentilesRangoMedio;
  humedad_2s: PercentilesRangoMedio;
}

export interface FactorRiesgo {
  variable: string;
  texto: string;
}

export interface PrediccionVigente {
  anio: number;
  semana_epi: number;
  horizonte: string;
  probabilidad: number;
  nivel: NivelLugar;
  factores: FactorRiesgo[];
  version_modelo: string;
  emitida_en: string;
}

export interface CentroPaquete {
  id: string;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  lat: number | null;
  lon: number | null;
  tipo: string;
  tiene_urgencias: boolean | null;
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
    anios_con_brote_5: number;
    casos_hist_semana: Record<string, number>;
    temp_normal: Record<string, number>;
  };
  percentiles_clima: {
    mes: Record<string, PercentilesClimaMes>;
  };
  oni: {
    valor: number;
    trimestre: string;
    anio: number;
  };
  prediccion_vigente: PrediccionVigente | null;
  centros: CentroPaquete[];
  version_precauciones: string | null;
}

export interface PaqueteCache {
  cod_divipola: string;
  version: string;
  actualizado_en: string;
  json: PaqueteMunicipio;
}

export interface PaqueteResultado {
  paquete: PaqueteMunicipio | null; // Esquema del Contrato 2
  origen: 'red' | 'cache' | 'sin_datos';
  desactualizado: boolean; // true si generado_en tiene más de 14 días
}

export interface CentroConDistancia {
  id: string;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  lat: number | null;
  lon: number | null;
  tipo: string;
  tiene_urgencias: boolean | null;
  distancia_km: number | null; // null si no hay coordenadas del usuario o del centro
}

export interface FiltroRegistros {
  estado?: EstadoSync;
  tipo?: TipoRegistro;
}

export interface InfoModeloManifiesto {
  version: string;
  onnx: string | null;
  meta: string | null;
}

export interface ManifiestoModelos {
  riesgo?: InfoModeloManifiesto;
  sintomas?: InfoModeloManifiesto;
  reglas?: {
    version: string;
    url?: string | null;
  };
  [clave: string]: unknown;
}

export interface ResultadoManifiesto {
  manifiesto: ManifiestoModelos | null;
  origen: 'red' | 'cache' | 'sin_datos';
  actualizado_en: string | null;
  cambio_version: boolean;
}
