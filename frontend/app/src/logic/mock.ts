/**
 * FUNCIONES SIMULADAS de Isabella (reglas y modelos). Mismas firmas que las reales.
 * Cuando ella suba `src/logic/index.ts`, `src/services.ts` cambia el import y este archivo se borra.
 * Reglas aquí = versión mínima para poder recorrer la app; NO son el motor clínico final.
 */
import type {
  Factor,
  PaqueteMunicipio,
  Precaucion,
  RespuestasLugar,
  RespuestasSintomas,
  ResultadoLugar,
  ResultadoSintomas,
  NivelLugar,
  Respuesta,
} from '../types'

const VERSION_REGLAS = 'ops-mock'
const VERSION_MODELO = 'falso'

const CATALOGO: (Precaucion & { si?: (r: RespuestasLugar) => boolean; minimo?: NivelLugar })[] = [
  { id: 'p1', texto: 'Voltea o elimina llantas, botellas y recipientes que puedan acumular agua.', prioridad: 1, si: (r) => r.llantas || r.recipientes },
  { id: 'p2', texto: 'Lava y tapa el tanque o los recipientes de agua; no los vacíes si los necesitas por los cortes.', prioridad: 1, si: (r) => r.cortes_agua || r.agua_almacenada },
  { id: 'p3', texto: 'Usa repelente (el que sea seguro para tu edad) y toldillo al dormir.', prioridad: 2, minimo: 'medio' },
  { id: 'p4', texto: 'Usa ropa de manga larga en las horas de más mosquitos (amanecer y atardecer).', prioridad: 3, minimo: 'medio' },
  { id: 'p5', texto: 'Saca la basura en bolsas cerradas y evita acumular residuos en el patio.', prioridad: 2, si: (r) => r.basura },
  { id: 'p6', texto: 'Limpia canaletas y desagües para que el agua no se estanque.', prioridad: 3, si: (r) => r.lluvia_2s === 'mucha' || r.vegetacion },
  { id: 'p7', texto: 'Cambia el agua de platos de plantas y bebederos cada 2 o 3 días.', prioridad: 3 },
  { id: 'p8', texto: 'Pon mallas en ventanas y puertas si puedes.', prioridad: 4, minimo: 'alto' },
  { id: 'p9', texto: 'Avisa a tu vecindario y reporta criaderos o fumigaciones pendientes en la app.', prioridad: 4 },
  { id: 'p10', texto: 'Si tienes fiebre, haz el cuestionario de síntomas y consulta si te lo recomienda.', prioridad: 5 },
]

const ORDEN: NivelLugar[] = ['bajo', 'medio', 'alto']
const subir = (n: NivelLugar): NivelLugar => ORDEN[Math.min(ORDEN.indexOf(n) + 1, 2)]

export function seleccionarPrecauciones(nivel: NivelLugar, r: RespuestasLugar): Precaucion[] {
  const rank = ORDEN.indexOf(nivel)
  return CATALOGO.filter((p) => (p.si ? p.si(r) : true) && (!p.minimo || ORDEN.indexOf(p.minimo) <= rank))
    .sort((a, b) => a.prioridad - b.prioridad)
    .slice(0, 8)
    .map(({ id, texto, prioridad }) => ({ id, texto, prioridad }))
}

export function evaluarLugar(r: RespuestasLugar, paquete: PaqueteMunicipio | null): ResultadoLugar {
  const pred = paquete?.prediccion_vigente ?? null
  const base = pred?.probabilidad ?? 0.3
  let nivel: NivelLugar = base < 0.2 ? 'bajo' : base < 0.5 ? 'medio' : 'alto'
  const ajustes: string[] = []
  const entorno = [r.agua_almacenada, r.cortes_agua, r.llantas, r.basura, r.recipientes, r.vegetacion].filter(Boolean).length
  if (entorno >= 3) { nivel = subir(nivel); ajustes.push('entorno_3_factores') }
  if (r.casos_cerca) { nivel = subir(nivel); ajustes.push('casos_cerca') }

  const factores: Factor[] = [...(pred?.factores ?? [])]
  if (r.lluvia_2s === 'mucha') factores.push({ variable: 'lluvia_2s', texto: 'Lluvias por encima de lo normal hace 2 semanas' })
  if (r.calor === 'mas') factores.push({ variable: 'temp_2s', texto: 'Más calor de lo normal en las últimas semanas' })
  if (entorno >= 3) factores.push({ variable: 'entorno', texto: 'Varios lugares con agua estancada en tu entorno' })
  if (r.casos_cerca) factores.push({ variable: 'casos_cerca', texto: 'Conoces casos de dengue cerca de ti' })
  const unicos = factores.filter((f, i) => factores.findIndex((g) => g.variable === f.variable) === i).slice(0, 3)

  return {
    probabilidad: pred ? base : null,
    nivel,
    frecuencia: `${Math.max(1, Math.round(base * 10))} de cada 10`,
    factores: unicos,
    precauciones: seleccionarPrecauciones(nivel, r),
    ajustes_reglas: ajustes,
    fecha_dato: pred?.emitida_en ?? null,
    version_modelo: pred?.version_modelo ?? VERSION_MODELO,
    version_reglas: VERSION_REGLAS,
  }
}

const TIPICOS = ['cefalea', 'dolrretroo', 'malgias', 'artralgia', 'erupcionr'] as const

export function evaluarSintomas(r: RespuestasSintomas): ResultadoSintomas {
  const base = { version_modelo: VERSION_MODELO, version_reglas: VERSION_REGLAS }
  const hayAlarma = Object.values(r.alarma).some((v: Respuesta | undefined) => v !== undefined && v !== 'no')
  if (hayAlarma) {
    return {
      nivel: 'urgencias', recomienda_prueba: true, probabilidad: null, ajuste_regla: null,
      mensajes: ['Ve a urgencias ahora. Si no puedes llegar, llama al 123.'], ...base,
    }
  }
  const tipicos = TIPICOS.filter((k) => r.sintomas[k] === 'si').length
  const recomienda = r.sintomas.fiebre === 'si' && tipicos >= 2
  const prob = Math.min(0.9, 0.12 + 0.07 * tipicos + (r.sintomas.diarrea === 'si' ? 0.08 : 0) + ((r.dias_enfermedad ?? 0) >= 4 ? 0.12 : 0))
  let ajuste: ResultadoSintomas['ajuste_regla'] = null
  if (r.embarazo) ajuste = 'embarazo'
  else if (r.edad !== null && r.edad < 1) ajuste = 'menor_1'
  else if (r.edad !== null && r.edad > 65) ajuste = 'mayor_65'
  const hoy = prob >= 0.3 || ajuste !== null
  return {
    nivel: hoy ? 'consulta_hoy' : 'consulta_vigila',
    recomienda_prueba: recomienda,
    probabilidad: prob,
    ajuste_regla: ajuste,
    mensajes: [
      hoy
        ? 'Consulta hoy en un centro de salud.'
        : 'Consulta y vigila los signos de alarma; si aparece uno, ve a urgencias.',
    ],
    ...base,
  }
}
