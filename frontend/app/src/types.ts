/**
 * Tipos compartidos de la app. Son la PROPUESTA de contrato 6 (docs/contratos.md):
 * las pantallas (Juan José) solo dependen de estas firmas; Isabella (src/logic) y
 * Luis (src/offline) las implementan de verdad y reemplazan los mock.ts.
 * Los valores permitidos coinciden con el contrato 4 (/v1/sync).
 */

export type Respuesta = 'si' | 'no' | 'no_se'
export type NivelLugar = 'bajo' | 'medio' | 'alto'
export type NivelSintomas = 'urgencias' | 'consulta_hoy' | 'consulta_vigila'
export type TipoReporte = 'casos_en_zona' | 'criadero' | 'fumigacion_pendiente'
export type RangoEdad = '<1' | '1-4' | '5-14' | '15-44' | '45-64' | '65+'

export interface Municipio {
  cod: string
  nombre: string
  depto: string
  lat: number
  lon: number
}

/** Resultado de ubicacionActual() (Luis). `celda_geo` = "lat,lon" con 2 decimales. */
export interface Ubicacion {
  lat: number
  lon: number
  cod_divipola: string
  celda_geo: string
}

// ---------- Cuestionario del lugar (F1) ----------
export interface RespuestasLugar {
  zona: 'urbana' | 'rural'
  agua_almacenada: boolean
  cortes_agua: boolean
  llantas: boolean
  basura: boolean
  recipientes: boolean
  vegetacion: boolean
  lluvia_2s: 'nada' | 'poca' | 'normal' | 'mucha'
  calor: 'menos' | 'igual' | 'mas'
  casos_cerca: boolean
}

export interface Factor {
  variable: string
  texto: string
}

export interface Precaucion {
  id: string
  texto: string
  prioridad: number
}

/** evaluarLugar(respuestas, paquete) → ResultadoLugar (Isabella) */
export interface ResultadoLugar {
  probabilidad: number | null
  nivel: NivelLugar
  frecuencia: string // "3 de cada 10"
  factores: Factor[] // máximo 3
  precauciones: Precaucion[] // 5 a 8
  ajustes_reglas: string[] // p. ej. "entorno_3_factores", "casos_cerca"
  fecha_dato: string | null // ISO: cuándo se calculó la predicción base
  version_modelo: string
  version_reglas: string
}

// ---------- Cuestionario de síntomas (F4) ----------
export type SignoAlarma =
  | 'dolor_abdominal_intenso'
  | 'vomito_persistente'
  | 'sangrado'
  | 'somnolencia'
  | 'mareo_al_pararse'
  | 'dificultad_respirar'

export type VariableModeloB =
  | 'fiebre'
  | 'cefalea'
  | 'dolrretroo'
  | 'malgias'
  | 'artralgia'
  | 'erupcionr'
  | 'diarrea'

export interface RespuestasSintomas {
  /** Si la persona ya respondió "sí" o "no sé" a un signo de alarma, el resto puede faltar. */
  alarma: Partial<Record<SignoAlarma, Respuesta>>
  sintomas: Partial<Record<VariableModeloB, Respuesta>>
  dias_enfermedad: number | null
  /** Años (6 meses = 0.5). Se usa en el teléfono; no se envía exacta. */
  edad: number | null
  sexo: 'f' | 'm' | null
  embarazo: boolean
}

/** evaluarSintomas(respuestas) → ResultadoSintomas (Isabella) */
export interface ResultadoSintomas {
  nivel: NivelSintomas
  recomienda_prueba: boolean // regla OPS: fiebre + 2 síntomas típicos
  probabilidad: number | null // null si hubo signo de alarma (no se consulta el modelo)
  ajuste_regla: 'embarazo' | 'menor_1' | 'mayor_65' | null
  mensajes: string[]
  version_modelo: string
  version_reglas: string
}

// ---------- Registros guardados / enviados (contrato 4) ----------
export type EstadoSync = 'local' | 'pendiente' | 'enviado' | 'error'

interface RegistroBase {
  id: string
  creado_en: string
  cod_divipola: string
  celda_geo: string
}

export interface RegistroLugar extends RegistroBase {
  tipo: 'evaluacion_lugar'
  respuestas: RespuestasLugar
  probabilidad: number | null
  nivel: NivelLugar
  version_modelo: string
  version_reglas: string
}

export interface RegistroSintomas extends RegistroBase {
  tipo: 'test_sintomas'
  rango_edad: RangoEdad | null
  sintomas: Record<string, Respuesta>
  dias_enfermedad: number | null
  signo_alarma: boolean
  recomienda_prueba: boolean
  nivel: NivelSintomas
  probabilidad: number | null
  version_modelo: string
  version_reglas: string
}

export interface RegistroReporte extends RegistroBase {
  tipo: 'reporte'
  tipo_reporte: TipoReporte
  descripcion: string
}

/** Lo que las pantallas pasan a guardarRegistro: sin id, fecha ni ubicación (las pone Luis). */
export type NuevoRegistro =
  | Omit<RegistroLugar, 'id' | 'creado_en' | 'cod_divipola' | 'celda_geo'>
  | Omit<RegistroSintomas, 'id' | 'creado_en' | 'cod_divipola' | 'celda_geo'>
  | Omit<RegistroReporte, 'id' | 'creado_en' | 'cod_divipola' | 'celda_geo'>

export type Registro = (RegistroLugar | RegistroSintomas | RegistroReporte) & {
  estado_sync: EstadoSync
}

// ---------- Paquete del municipio (contrato 2) ----------
export interface Centro {
  id: string
  nombre: string
  direccion: string | null
  telefono: string | null
  lat: number | null
  lon: number | null
  tipo: string | null
  tiene_urgencias: boolean | null
}

export interface PrediccionVigente {
  anio: number
  semana_epi: number
  horizonte: string
  probabilidad: number
  nivel: NivelLugar
  factores: Factor[]
  version_modelo: string
  emitida_en: string
}

export interface PaqueteMunicipio {
  cod_divipola: string
  nombre: string
  departamento: string
  version: string
  generado_en: string
  lat: number
  lon: number
  prediccion_vigente: PrediccionVigente | null
  centros: Centro[]
  [campo: string]: unknown // variables_fijas, percentiles_clima, oni… (los usa Isabella)
}

export interface ResultadoEnvio {
  enviados: number
  pendientes: number
  error?: string
}
