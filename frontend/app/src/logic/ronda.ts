// "Ronda de 10 minutos": las precauciones de la casa se vuelven una lista semanal para marcar.
// Una vez por semana porque el Aedes pasa de huevo a adulto en unos 7 a 10 días (MinSalud, EGI arbovirosis):
// si cada semana se eliminan los criaderos, el mosquito no alcanza a nacer. Funciones puras; el guardado es de la pantalla.
import { fechaLocal } from './seguimiento';

/** Precauciones que son tareas de la ronda (se hacen y se terminan), con su frase en primera persona. */
export const ACCIONES_RONDA: Record<string, string> = {
  tanque_lavar_tapar: 'Lavé el tanque con cepillo y lo tapé',
  tapar_recipientes_agua: 'Tapé tanques, baldes y recipientes con agua',
  vaciar_recipientes_agua: 'Vacié y cepillé los recipientes que no uso',
  llantas: 'Guardé, perforé o entregué las llantas',
  recipientes_voltear: 'Volteé o boté tapas, botellas y materas con agua',
  basura: 'Saqué la basura en bolsas cerradas',
  vegetacion: 'Revisé plantas, canaletas y platos de matas',
  floreros: 'Cambié el agua de floreros y bebederos',
  revision_semanal: 'Recorrí la casa buscando agua quieta',
  reportar_criaderos: 'Reporté los criaderos que vi afuera',
};

/** Siempre está, aunque el resultado no la incluya: es la ronda misma. */
const BASE = 'revision_semanal';
export const DIAS_SEMANA = 7;
/** Una semana cuenta para la racha si se hizo al menos el 80 % de la ronda. */
export const META = 0.8;

export interface AccionRonda { id: string; texto: string; hecha: boolean; hecha_en: string | null }
export interface SemanaRonda { inicio: string; hechas: number; total: number }
export interface Ronda {
  cod_divipola: string;
  /** Fecha local AAAA-MM-DD en que empezó la semana actual. */
  inicio: string;
  acciones: AccionRonda[];
  /** Semanas anteriores, de la más vieja a la más reciente. */
  historial: SemanaRonda[];
  creada_en: string;
}

const DIA_MS = 86_400_000;
const aUTC = (f: string) => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d); };
const sumar = (f: string, dias: number) => {
  const d = new Date(aUTC(f) + dias * DIA_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

/** Crea la ronda con las precauciones del resultado que son tareas de la casa (en su orden de prioridad). */
export function crearRonda(precauciones: { id: string }[], codDivipola: string, ahora: Date = new Date()): Ronda {
  const ids = precauciones.map((p) => p.id).filter((id) => id in ACCIONES_RONDA);
  if (!ids.includes(BASE)) ids.push(BASE);
  return {
    cod_divipola: codDivipola,
    inicio: fechaLocal(ahora),
    acciones: ids.map((id) => ({ id, texto: ACCIONES_RONDA[id], hecha: false, hecha_en: null })),
    historial: [],
    creada_en: ahora.toISOString(),
  };
}

/**
 * Crea la ronda o la actualiza con un resultado nuevo sin perder lo de la semana: conserva lo ya marcado,
 * el inicio de la semana y el historial. Si la semana venció, empieza una nueva.
 */
export function actualizarRonda(prev: Ronda | null, precauciones: { id: string }[], codDivipola: string, ahora: Date = new Date()): Ronda {
  const nueva = crearRonda(precauciones, codDivipola, ahora);
  if (!prev) return nueva;
  const base = vencida(prev, ahora) ? nuevaSemana(prev, ahora) : prev;
  const antes = new Map(base.acciones.map((a) => [a.id, a]));
  return {
    ...base,
    cod_divipola: codDivipola,
    acciones: nueva.acciones.map((a) => antes.get(a.id) ?? a),
  };
}

export function marcar(r: Ronda, id: string, hecha: boolean, ahora: Date = new Date()): Ronda {
  return { ...r, acciones: r.acciones.map((a) => (a.id === id ? { ...a, hecha, hecha_en: hecha ? ahora.toISOString() : null } : a)) };
}

export function progreso(r: Pick<Ronda, 'acciones'>): { hechas: number; total: number; porcentaje: number } {
  const total = r.acciones.length;
  const hechas = r.acciones.filter((a) => a.hecha).length;
  return { hechas, total, porcentaje: total === 0 ? 0 : Math.round((hechas / total) * 100) };
}

export function diasDesdeInicio(r: Pick<Ronda, 'inicio'>, hoy: Date = new Date()): number {
  return Math.floor((aUTC(fechaLocal(hoy)) - aUTC(r.inicio)) / DIA_MS);
}

/** Pasaron 7 días: toca una ronda nueva. */
export function vencida(r: Ronda, hoy: Date = new Date()): boolean {
  return diasDesdeInicio(r, hoy) >= DIAS_SEMANA;
}

/** Fecha AAAA-MM-DD de la próxima ronda. */
export function proximaRonda(r: Pick<Ronda, 'inicio'>): string {
  return sumar(r.inicio, DIAS_SEMANA);
}

/** Cierra la semana actual (pasa al historial) y empieza otra con todo sin marcar. */
export function nuevaSemana(r: Ronda, hoy: Date = new Date()): Ronda {
  const { hechas, total } = progreso(r);
  return {
    ...r,
    inicio: fechaLocal(hoy),
    historial: [...r.historial, { inicio: r.inicio, hechas, total }].slice(-12),
    acciones: r.acciones.map((a) => ({ ...a, hecha: false, hecha_en: null })),
  };
}

/** Semanas seguidas cumpliendo la meta (≥ 80 %), contando la actual si ya la cumple. */
export function racha(r: Ronda): number {
  let n = 0;
  for (let i = r.historial.length - 1; i >= 0; i--) {
    const s = r.historial[i];
    if (s.total > 0 && s.hechas / s.total >= META) n++;
    else break;
  }
  const p = progreso(r);
  return p.total > 0 && p.hechas / p.total >= META ? n + 1 : n;
}
