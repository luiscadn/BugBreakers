/**
 * Conversión pura de lo que responde el flujo de preguntas a los tipos de la lógica (contrato 6).
 * Sin React ni servicios: solo tipos, para poder probarla en Vitest (entorno node).
 */
import type { Valores } from './Flujo'
import type {
  IdSignoAlarma, IdSintoma, Respuesta3, RespuestasLugar, RespuestasSintomas,
} from '../services'

const RESPUESTAS3: readonly string[] = ['si', 'no', 'no_se']

/** Lo que no se llegó a preguntar cuenta como "no sé": nunca se inventa un "no". */
export function respuesta3(x: string | number | null | undefined): Respuesta3 {
  return typeof x === 'string' && RESPUESTAS3.includes(x) ? (x as Respuesta3) : 'no_se'
}

export const CAMPOS_ENTORNO = ['agua_almacenada', 'cortes_agua', 'llantas', 'basura', 'recipientes', 'vegetacion'] as const

export function aRespuestasLugar(v: Valores, cod_divipola: string): RespuestasLugar {
  const o = (x: unknown, validos: readonly string[], porDefecto: string) =>
    (typeof x === 'string' && validos.includes(x) ? x : porDefecto)
  return {
    cod_divipola,
    zona: o(v.zona, ['urbana', 'rural'], 'urbana') as RespuestasLugar['zona'],
    agua_almacenada: respuesta3(v.agua_almacenada),
    cortes_agua: respuesta3(v.cortes_agua),
    llantas: respuesta3(v.llantas),
    basura: respuesta3(v.basura),
    recipientes: respuesta3(v.recipientes),
    vegetacion: respuesta3(v.vegetacion),
    lluvia_2s: o(v.lluvia_2s, ['nada', 'poca', 'normal', 'mucha'], 'normal') as RespuestasLugar['lluvia_2s'],
    calor: o(v.calor, ['menos', 'igual', 'mas'], 'igual') as RespuestasLugar['calor'],
    casos_cerca: respuesta3(v.casos_cerca),
  }
}

/** Prefijo con el que el flujo identifica las preguntas de signos de alarma. */
export const PREFIJO_ALARMA = 'alarma_'

export function aRespuestasSintomas(
  v: Valores,
  idsAlarma: readonly IdSignoAlarma[],
  idsSintomas: readonly IdSintoma[],
): RespuestasSintomas {
  const alarma = {} as RespuestasSintomas['alarma']
  // Si el flujo se cortó en un signo de alarma ("sí" o "no sé"), los signos que no alcanzaron a preguntarse
  // van como "no": la persona ya va a urgencias y el registro no debe decir que los marcó.
  // Sin corte, lo no respondido sigue siendo "no sé" (que cuenta como sí: seguridad clínica).
  const respondidos = idsAlarma.filter((id) => (PREFIJO_ALARMA + id) in v)
  const corto = respondidos.some((id) => respuesta3(v[PREFIJO_ALARMA + id]) !== 'no')
  for (const id of idsAlarma) {
    const k = PREFIJO_ALARMA + id
    alarma[id] = corto && !(k in v) ? 'no' : respuesta3(v[k])
  }
  const sintomas = {} as RespuestasSintomas['sintomas']
  for (const id of idsSintomas) sintomas[id] = respuesta3(v[id])
  return {
    alarma,
    sintomas,
    dias_enfermedad: typeof v.dias_enfermedad === 'number' ? v.dias_enfermedad : null,
    edad: typeof v.edad === 'number' ? v.edad : null,
    sexo: v.sexo === 'f' || v.sexo === 'm' ? v.sexo : 'no_se',
    // Solo se pregunta a mujeres; para el resto es "no" (la lógica ignora el embarazo si sexo = 'm').
    embarazo: v.sexo === 'f' ? respuesta3(v.embarazo) : 'no',
  }
}

/** ¿Se debe preguntar por el embarazo? Solo si es mujer y la edad es compatible (o no se sabe). */
export function preguntarEmbarazo(v: Valores): boolean {
  if (v.sexo !== 'f') return false
  return typeof v.edad !== 'number' || (v.edad >= 10 && v.edad <= 55)
}
