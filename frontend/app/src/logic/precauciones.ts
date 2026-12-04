// Motor de precauciones (contrato 5). Función pura: mismas entradas, misma salida.
import catalogo from './data/precauciones.json';
import type { NivelRiesgo, Precaucion, RespuestasLugar } from './tipos';

export const VERSION_PRECAUCIONES: string = catalogo.version;

const ORDEN_NIVEL: Record<NivelRiesgo, number> = { bajo: 0, medio: 1, alto: 2 };

export interface Condicion {
  campo: string;
  op: 'eq' | 'neq' | 'in' | 'gte';
  valor: unknown;
}

interface PrecaucionCatalogo extends Precaucion {
  condiciones: Condicion[];
  contraindicaciones: Condicion[];
}

/** Campos que pueden usar las condiciones: respuestas del lugar + derivados. */
export type ContextoCondiciones = Record<string, unknown>;

export function cumple(c: Condicion, ctx: ContextoCondiciones): boolean {
  const v = ctx[c.campo];
  switch (c.op) {
    case 'eq':
      return v === c.valor;
    case 'neq':
      return v !== c.valor;
    case 'in':
      return Array.isArray(c.valor) && c.valor.includes(v);
    case 'gte':
      return typeof v === 'number' && typeof c.valor === 'number' && v >= c.valor;
    default:
      return false;
  }
}

function aPublica({ id, texto, nivel_minimo, prioridad, fuente }: PrecaucionCatalogo): Precaucion {
  return { id, texto, nivel_minimo, prioridad, fuente };
}

/**
 * 1. Filtra por nivel_minimo ≤ nivel.
 * 2. Quita las que no cumplen todas sus condiciones o cumplen alguna contraindicación.
 * 3. Ordena por prioridad (empate: orden del archivo).
 * 4. Toma hasta max_acciones; si quedan menos de min_acciones, completa con las generales
 *    (sin condiciones) de cualquier nivel que no estén ya y no estén contraindicadas.
 */
export function seleccionarPrecauciones(
  nivel: NivelRiesgo,
  respuestas: Partial<RespuestasLugar>,
  derivados: ContextoCondiciones = {},
): Precaucion[] {
  const ctx: ContextoCondiciones = { ...respuestas, ...derivados, nivel };
  const todas = (catalogo.precauciones as PrecaucionCatalogo[]).map((p, i) => ({ p, i }));
  const permitida = ({ p }: { p: PrecaucionCatalogo }) => !p.contraindicaciones.some((c) => cumple(c, ctx));
  const porPrioridad = (a: { p: PrecaucionCatalogo; i: number }, b: { p: PrecaucionCatalogo; i: number }) =>
    a.p.prioridad - b.p.prioridad || a.i - b.i;

  const elegidas = todas
    .filter(({ p }) => ORDEN_NIVEL[p.nivel_minimo] <= ORDEN_NIVEL[nivel])
    .filter(({ p }) => p.condiciones.every((c) => cumple(c, ctx)))
    .filter(permitida)
    .sort(porPrioridad)
    .slice(0, catalogo.max_acciones);

  if (elegidas.length < catalogo.min_acciones) {
    const ya = new Set(elegidas.map(({ p }) => p.id));
    const relleno = todas
      .filter(({ p }) => !ya.has(p.id) && p.condiciones.length === 0)
      .filter(permitida)
      .sort((a, b) => ORDEN_NIVEL[a.p.nivel_minimo] - ORDEN_NIVEL[b.p.nivel_minimo] || porPrioridad(a, b));
    elegidas.push(...relleno.slice(0, catalogo.min_acciones - elegidas.length));
  }
  return elegidas.map(({ p }) => aPublica(p));
}
