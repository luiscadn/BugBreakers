// Única puerta de entrada a la lógica para las pantallas (contrato 6).
import reglas from './data/reglas_ops.json';
import type { IdSignoAlarma, IdSintoma } from './tipos';

export * from './tipos';
export { evaluarSintomas, rangoEdad, VERSION_REGLAS } from './sintomas';
export { evaluarLugar, semanaEpi } from './lugar';
export { seleccionarPrecauciones, VERSION_PRECAUCIONES } from './precauciones';
export { cargarModelo, configurarFuente } from './modelos';
export {
  activo as seguimientoActivo, chequeoDeHoy, convieneSeguimiento, diaDeEnfermedad, fase, FASE_CRITICA, iniciarSeguimiento,
  mensajeFase, registrarChequeo, ULTIMO_DIA,
} from './seguimiento';
export type { Chequeo, Fase, Seguimiento } from './seguimiento';
export {
  ACCIONES_RONDA, actualizarRonda, crearRonda, DIAS_SEMANA, marcar as marcarAccionRonda, nuevaSemana, progreso as progresoRonda, proximaRonda,
  racha as rachaRonda, vencida as rondaVencida,
} from './ronda';
export type { AccionRonda, Ronda, SemanaRonda } from './ronda';
export { registroDeLugar, registroDeSintomas, registroDeReporte, MAX_DESCRIPCION } from './registros';
export type {
  RegistroLugar, RegistroSintomas, RegistroReporte, RespuestasLugarSync, TipoReporte, UbicacionRegistro,
} from './registros';

export interface Pregunta<T extends string> {
  id: T;
  pregunta: string;
  ayuda: string;
}

/** Preguntas de signos de alarma, en el orden en que se muestran (van primero). */
export function preguntasSignosAlarma(): Pregunta<IdSignoAlarma>[] {
  return reglas.signos_alarma as Pregunta<IdSignoAlarma>[];
}

/** Signos de alarma en frase corta, para la lista "ve a urgencias si aparece" de los resultados. */
export function signosAlarmaCortos(): { id: IdSignoAlarma; texto: string }[] {
  return reglas.signos_alarma.map((s) => ({ id: s.id as IdSignoAlarma, texto: s.corto }));
}

/** Preguntas de los 7 síntomas del Modelo B. */
export function preguntasSintomas(): Pregunta<IdSintoma>[] {
  return reglas.sintomas as Pregunta<IdSintoma>[];
}

/** Textos obligatorios. Las pantallas los leen de aquí y no los copian. */
export function mensajes(): typeof reglas.mensajes {
  return reglas.mensajes;
}
