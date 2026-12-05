// Cuestionario de síntomas: reglas OPS → regla de prueba → Modelo B → ajustes por edad y embarazo.
// Debe dar lo mismo que backend/app/features/evaluacion/logica.py (evaluar_sintomas).
import reglas from './data/reglas_ops.json';
import { cargarModelo } from './modelos';
import type {
  IdSignoAlarma,
  IdSintoma,
  RangoEdad,
  Respuesta3,
  RespuestasSintomas,
  ResultadoSintomas,
} from './tipos';

export const VERSION_REGLAS: string = reglas.version;
export const IDS_ALARMA = reglas.signos_alarma.map((s) => s.id) as IdSignoAlarma[];
export const IDS_SINTOMAS = reglas.sintomas.map((s) => s.id) as IdSintoma[];

const activan = new Set<string>(reglas.signo_alarma_activan);
const M = reglas.mensajes;

/** Paso 1. Un "sí" o un "no sé" en cualquier signo de alarma activa urgencias. */
export function signosActivados(alarma: Partial<Record<IdSignoAlarma, Respuesta3>>): IdSignoAlarma[] {
  return IDS_ALARMA.filter((id) => activan.has(alarma[id] ?? 'no'));
}

/** Paso 2. Fiebre + al menos 2 síntomas típicos (solo cuentan los "sí"). */
export function recomiendaPrueba(sintomas: Partial<Record<IdSintoma, Respuesta3>>): boolean {
  const r = reglas.regla_prueba;
  if (sintomas[r.requiere as IdSintoma] !== 'si') return false;
  return r.tipicos.filter((t) => sintomas[t as IdSintoma] === 'si').length >= r.minimo_tipicos;
}

const a01 = (r: Respuesta3 | undefined): number | null => (r === 'si' ? 1 : r === 'no' ? 0 : null);

/** Vector del Modelo B en nombres del contrato 1. null = "no sé" (se envía como NaN). */
export function variablesModeloB(r: RespuestasSintomas): Record<string, number | null> {
  const v: Record<string, number | null> = {};
  for (const id of IDS_SINTOMAS) v[id] = a01(r.sintomas[id]);
  v.dias_enfermedad = r.dias_enfermedad === null ? null : Math.min(30, Math.max(0, r.dias_enfermedad));
  v.edad = r.edad;
  v.sexo_f = r.sexo === 'f' ? 1 : r.sexo === 'm' ? 0 : null;
  return v;
}

export function rangoEdad(edad: number | null): RangoEdad | null {
  if (edad === null || Number.isNaN(edad)) return null;
  if (edad < 1) return '<1';
  if (edad < 5) return '1-4';
  if (edad < 15) return '5-14';
  if (edad < 45) return '15-44';
  if (edad < 65) return '45-64';
  return '65+';
}

/** Paso 4. Reglas que suben a "consulta hoy". "No sé" en embarazo cuenta como sí. */
export function ajusteRegla(r: RespuestasSintomas): ResultadoSintomas['ajuste_regla'] {
  if (r.sexo !== 'm' && (r.embarazo === 'si' || (r.sexo === 'f' && r.embarazo === 'no_se'))) return 'embarazo';
  if (r.edad !== null && r.edad < 1) return 'menor_1';
  if (r.edad !== null && r.edad > 65) return 'mayor_65';
  return null;
}

/** Respaldo si el ONNX no carga: la regla OPS decide (con prueba → consulta hoy). */
const VERSION_RESPALDO = 'regla-ops-respaldo';

export async function evaluarSintomas(r: RespuestasSintomas): Promise<ResultadoSintomas> {
  const signos = signosActivados(r.alarma);
  const prueba = recomiendaPrueba(r.sintomas);
  const base = {
    signo_alarma: signos.length > 0,
    signos_activados: signos,
    recomienda_prueba: prueba,
    rango_edad: rangoEdad(r.edad),
    version_reglas: VERSION_REGLAS,
  };

  if (signos.length > 0) {
    // Sin modelo: seguridad clínica primero.
    return {
      ...base,
      nivel: 'urgencias',
      probabilidad: null,
      ajuste_regla: null,
      mensajes: [M.urgencias, M.no_diagnostico, M.no_aines],
      version_modelo: 'regla-ops',
    };
  }

  let probabilidad: number | null = null;
  let version_modelo = VERSION_RESPALDO;
  let nivel: ResultadoSintomas['nivel'];
  try {
    const modelo = await cargarModelo('sintomas');
    probabilidad = Math.round((await modelo.probabilidad(variablesModeloB(r))) * 10000) / 10000;
    version_modelo = modelo.meta.version;
    const umbral = modelo.meta.umbrales?.prioridad_hoy ?? reglas.umbral_prioridad_hoy_defecto;
    nivel = probabilidad >= umbral ? 'consulta_hoy' : 'consulta_vigila';
  } catch {
    nivel = prueba ? 'consulta_hoy' : 'consulta_vigila';
  }

  const ajuste = ajusteRegla(r);
  if (ajuste) nivel = 'consulta_hoy';

  const mensajes = [M[nivel]];
  if (ajuste) mensajes.push(reglas.ajustes_sintomas.find((a) => a.id === ajuste)!.explicacion);
  if (prueba) mensajes.push(M.recomienda_prueba);
  mensajes.push(M.no_diagnostico, M.no_aines);

  return { ...base, nivel, probabilidad, ajuste_regla: ajuste, mensajes, version_modelo };
}
