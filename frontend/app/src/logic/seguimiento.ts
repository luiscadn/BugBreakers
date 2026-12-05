// Seguimiento de la fase crítica del dengue (OPS/OMS, Dengue: guías para la atención de enfermos en la Región
// de las Américas, 2.ª ed., 2016). La fase crítica va del día 3 al 7 de enfermedad, cuando baja la fiebre: ahí
// aparecen los signos de alarma y ocurren las muertes evitables. Funciones puras: el guardado lo hace la pantalla.
import type { RespuestasSintomas, ResultadoSintomas } from './tipos';

export type Fase = 'febril' | 'critica' | 'recuperacion' | 'terminado';

export interface Chequeo {
  /** Día de enfermedad en que se hizo el chequeo. */
  dia: number;
  /** Fecha local AAAA-MM-DD. */
  fecha: string;
  /** true si marcó al menos un signo de alarma. */
  con_signos: boolean;
}

export interface Seguimiento {
  /** Fecha local AAAA-MM-DD del primer día de síntomas (día 1). */
  inicio: string;
  /** true si no sabía hace cuántos días empezaron: se cuenta desde la consulta. */
  inicio_aproximado: boolean;
  creado_en: string;
  chequeos: Chequeo[];
  cerrado: boolean;
}

/** El seguimiento dura hasta el día 14: después ya no hay fase crítica que vigilar. */
export const ULTIMO_DIA = 14;
export const FASE_CRITICA = { desde: 3, hasta: 7 } as const;

const DIA_MS = 86_400_000;

/** Fecha local AAAA-MM-DD (sin hora, para contar días de calendario). */
export function fechaLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function aUTC(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

/** ¿Tiene sentido acompañar? Sí si no fue urgencias (ahí va al hospital) y hay o hubo fiebre (o no sabe). */
export function convieneSeguimiento(r: RespuestasSintomas, res: ResultadoSintomas): boolean {
  return res.nivel !== 'urgencias' && r.sintomas.fiebre !== 'no';
}

/** Crea el seguimiento. "Empezaron hace 2 días" → el día 1 fue anteayer y hoy es el día 3. */
export function iniciarSeguimiento(r: RespuestasSintomas, ahora: Date = new Date()): Seguimiento {
  const dias = r.dias_enfermedad === null ? 0 : Math.max(0, Math.min(30, Math.round(r.dias_enfermedad)));
  const hoy = aUTC(fechaLocal(ahora));
  const inicio = new Date(hoy - dias * DIA_MS);
  return {
    inicio: `${inicio.getUTCFullYear()}-${String(inicio.getUTCMonth() + 1).padStart(2, '0')}-${String(inicio.getUTCDate()).padStart(2, '0')}`,
    inicio_aproximado: r.dias_enfermedad === null,
    creado_en: ahora.toISOString(),
    chequeos: [],
    cerrado: false,
  };
}

/** Día de enfermedad hoy (el día en que empezaron los síntomas es el día 1). */
export function diaDeEnfermedad(s: Pick<Seguimiento, 'inicio'>, hoy: Date = new Date()): number {
  return Math.floor((aUTC(fechaLocal(hoy)) - aUTC(s.inicio)) / DIA_MS) + 1;
}

export function fase(dia: number): Fase {
  if (dia > ULTIMO_DIA) return 'terminado';
  if (dia < FASE_CRITICA.desde) return 'febril';
  if (dia <= FASE_CRITICA.hasta) return 'critica';
  return 'recuperacion';
}

/** Activo: no se cerró y no ha pasado el día 14. */
export function activo(s: Seguimiento | null, hoy: Date = new Date()): s is Seguimiento {
  return !!s && !s.cerrado && fase(diaDeEnfermedad(s, hoy)) !== 'terminado';
}

export function chequeoDeHoy(s: Seguimiento, hoy: Date = new Date()): Chequeo | null {
  return s.chequeos.find((c) => c.fecha === fechaLocal(hoy)) ?? null;
}

/** Registra el chequeo de hoy (si ya había uno hoy, lo reemplaza: un "sí" posterior manda). */
export function registrarChequeo(s: Seguimiento, conSignos: boolean, hoy: Date = new Date()): Seguimiento {
  const fecha = fechaLocal(hoy);
  const previo = s.chequeos.find((c) => c.fecha === fecha);
  const c: Chequeo = { dia: diaDeEnfermedad(s, hoy), fecha, con_signos: conSignos || !!previo?.con_signos };
  return { ...s, chequeos: [...s.chequeos.filter((x) => x.fecha !== fecha), c].sort((a, b) => a.dia - b.dia) };
}

/** Lo que se le dice a la persona según la fase (textos cortos, en lenguaje claro). */
export function mensajeFase(dia: number): { titulo: string; texto: string; cuidados: string[] } {
  const f = fase(dia);
  if (f === 'febril') {
    return {
      titulo: `Hoy es tu día ${dia}`,
      texto: `Es la fase de fiebre. Lo más importante viene entre el día ${FASE_CRITICA.desde} y el ${FASE_CRITICA.hasta}: te voy a preguntar cada día.`,
      cuidados: ['Toma mucho líquido: suero oral, agua, jugos, sopas.', 'Descansa y usa toldillo para que el mosquito no pique a nadie más.'],
    };
  }
  if (f === 'critica') {
    return {
      titulo: `Hoy es tu día ${dia}, el de más cuidado`,
      texto: 'Entre el día 3 y el 7, sobre todo cuando baja la fiebre, el dengue se puede complicar aunque te sientas mejor.',
      cuidados: ['Sigue tomando suero oral aunque no tengas sed.', 'Fíjate si orinas menos de lo normal.', 'No te quedes solo: que alguien sepa cómo estás.'],
    };
  }
  if (f === 'recuperacion') {
    return {
      titulo: `Hoy es tu día ${dia}`,
      texto: 'Ya pasó la fase de más riesgo. Es normal sentir cansancio unos días más.',
      cuidados: ['Sigue hidratándote y come liviano.', 'Si aparece un signo de alarma, igual ve a urgencias.'],
    };
  }
  return { titulo: 'Terminó el seguimiento', texto: 'Ya pasaron los días de riesgo.', cuidados: [] };
}
