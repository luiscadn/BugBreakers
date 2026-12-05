// Traductor: resultado de la lógica → registro listo para `guardarRegistro()` (contratos 4 y 6).
// Función pura: sin red ni IndexedDB. Lo que sale de aquí es lo ÚNICO que puede viajar a /v1/sync,
// así que aquí se decide qué se envía y qué se queda en el teléfono (edad exacta, sexo, embarazo,
// signos activados y mensajes NO salen).
import type {
  IdSignoAlarma,
  IdSintoma,
  NivelRiesgo,
  NivelSintomas,
  RangoEdad,
  Respuesta3,
  RespuestasLugar,
  RespuestasSintomas,
  ResultadoLugar,
  ResultadoSintomas,
} from './tipos';

export type TipoReporte = 'casos_en_zona' | 'criadero' | 'fumigacion_pendiente';

/** Dónde ocurrió el registro. `celda_geo` = "lat,lon" con 2 decimales (~1 km) o null si no hubo GPS. */
export interface UbicacionRegistro {
  cod_divipola: string;
  celda_geo: string | null;
}

/** Respuestas del lugar como las pide /v1/sync: booleanos ("no sé" cuenta como false). */
export interface RespuestasLugarSync {
  zona: RespuestasLugar['zona'];
  agua_almacenada: boolean;
  cortes_agua: boolean;
  llantas: boolean;
  basura: boolean;
  recipientes: boolean;
  vegetacion: boolean;
  lluvia_2s: RespuestasLugar['lluvia_2s'];
  calor: RespuestasLugar['calor'];
  casos_cerca: boolean;
}

export interface RegistroLugar extends UbicacionRegistro {
  tipo: 'evaluacion_lugar';
  respuestas: RespuestasLugarSync;
  probabilidad: number | null;
  nivel: NivelRiesgo;
  version_modelo: string;
  version_reglas: string;
}

export interface RegistroSintomas extends UbicacionRegistro {
  tipo: 'test_sintomas';
  /** null si la persona no sabe la edad. Pendiente con José David: que /v1/sync acepte null. */
  rango_edad: RangoEdad | null;
  /** Signos de alarma + síntomas en un solo diccionario, con "si" | "no" | "no_se". */
  sintomas: Record<IdSignoAlarma | IdSintoma, Respuesta3>;
  dias_enfermedad: number | null;
  signo_alarma: boolean;
  recomienda_prueba: boolean;
  nivel: NivelSintomas;
  probabilidad: number | null;
  version_modelo: string;
  version_reglas: string;
}

export interface RegistroReporte extends UbicacionRegistro {
  tipo: 'reporte';
  tipo_reporte: TipoReporte;
  descripcion: string | null;
}

export const MAX_DESCRIPCION = 280;

const PATRON_CELDA_GEO = /^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$/;
const PATRON_DIVIPOLA = /^\d{5}$/;

/** Solo "si" es true. "no" y "no sé" son false. */
const esSi = (r: Respuesta3): boolean => r === 'si';

function ubicacionValida(u: UbicacionRegistro): UbicacionRegistro {
  if (!PATRON_DIVIPOLA.test(u.cod_divipola)) {
    throw new RangeError(`cod_divipola inválido: se esperan 5 dígitos, llegó "${u.cod_divipola}"`);
  }
  // Una celda con más (o menos) de 2 decimales haría que el backend rechace el registro
  // (o recibiría una ubicación demasiado exacta). Mejor no enviarla.
  const celda = u.celda_geo !== null && PATRON_CELDA_GEO.test(u.celda_geo) ? u.celda_geo : null;
  return { cod_divipola: u.cod_divipola, celda_geo: celda };
}

export function registroDeLugar(
  r: RespuestasLugar,
  resultado: ResultadoLugar,
  ubicacion: UbicacionRegistro,
): RegistroLugar {
  return {
    tipo: 'evaluacion_lugar',
    ...ubicacionValida(ubicacion),
    respuestas: {
      zona: r.zona,
      agua_almacenada: esSi(r.agua_almacenada),
      cortes_agua: esSi(r.cortes_agua),
      llantas: esSi(r.llantas),
      basura: esSi(r.basura),
      recipientes: esSi(r.recipientes),
      vegetacion: esSi(r.vegetacion),
      lluvia_2s: r.lluvia_2s,
      calor: r.calor,
      casos_cerca: esSi(r.casos_cerca),
    },
    probabilidad: resultado.probabilidad,
    nivel: resultado.nivel,
    version_modelo: resultado.version_modelo,
    version_reglas: resultado.version_reglas,
  };
}

export function registroDeSintomas(
  r: RespuestasSintomas,
  resultado: ResultadoSintomas,
  ubicacion: UbicacionRegistro,
): RegistroSintomas {
  return {
    tipo: 'test_sintomas',
    ...ubicacionValida(ubicacion),
    // Del resultado, solo el rango: la edad exacta, el sexo y el embarazo se quedan en el teléfono.
    rango_edad: resultado.rango_edad,
    sintomas: { ...r.alarma, ...r.sintomas },
    dias_enfermedad: r.dias_enfermedad,
    signo_alarma: resultado.signo_alarma,
    recomienda_prueba: resultado.recomienda_prueba,
    nivel: resultado.nivel,
    probabilidad: resultado.probabilidad,
    version_modelo: resultado.version_modelo,
    version_reglas: resultado.version_reglas,
  };
}

/**
 * La descripción la escribe una persona: se recorta y, si pasa de 280 caracteres, se lanza un error
 * (la pantalla ya debe limitar el campo; aquí no se corta en silencio). Vacía → null.
 * La pantalla debe avisar que no escriban nombres, teléfonos ni direcciones.
 */
export function registroDeReporte(
  datos: { tipo_reporte: TipoReporte; descripcion: string },
  ubicacion: UbicacionRegistro,
): RegistroReporte {
  const descripcion = datos.descripcion.trim();
  if (descripcion.length > MAX_DESCRIPCION) {
    throw new RangeError(`La descripción supera ${MAX_DESCRIPCION} caracteres (${descripcion.length})`);
  }
  return {
    tipo: 'reporte',
    ...ubicacionValida(ubicacion),
    tipo_reporte: datos.tipo_reporte,
    descripcion: descripcion === '' ? null : descripcion,
  };
}
