/**
 * shortcut: simulado, se reemplaza al hacer merge de feature/app-reglas.
 *
 * Imita la API pública de `src/logic/index.ts` de Isabella (contrato 6): mismos nombres, firmas y
 * tipos de retorno (async donde ella es async), y los MISMOS textos de `data/reglas_ops.json`.
 * `tipos.ts` y `registros.ts` son copia idéntica de los suyos para que el merge sea limpio.
 * Al entrar su rama, en `src/services.ts` se cambia './logic/mock' por './logic' y este archivo se borra.
 * No es el motor clínico final: el "modelo" es una fórmula determinista, sin ONNX.
 */
import type {
  IdSignoAlarma,
  IdSintoma,
  NivelRiesgo,
  PaqueteMunicipio,
  Precaucion,
  RangoEdad,
  RespuestasLugar,
  RespuestasSintomas,
  ResultadoLugar,
  ResultadoSintomas,
  Respuesta3,
} from './tipos'

export * from './tipos'
export { registroDeLugar, registroDeSintomas, registroDeReporte, MAX_DESCRIPCION } from './registros'
export type {
  RegistroLugar, RegistroSintomas, RegistroReporte, RespuestasLugarSync, TipoReporte, UbicacionRegistro,
} from './registros'

// ---------- Textos y preguntas (copiados de reglas_ops.json de Isabella) ----------

export interface Pregunta<T extends string> {
  id: T
  pregunta: string
  ayuda: string
}

const SIGNOS_ALARMA: Pregunta<IdSignoAlarma>[] = [
  { id: 'dolor_abdominal_intenso', pregunta: '¿Tienes dolor de estómago fuerte o que no se quita?', ayuda: 'Dolor intenso y continuo en el abdomen, o que duele mucho al tocarlo.' },
  { id: 'vomito_persistente', pregunta: '¿Has vomitado 3 veces o más en un día, o no puedes retener líquidos?', ayuda: '' },
  { id: 'sangrado', pregunta: '¿Te sangran las encías o la nariz, o hay sangre en el vómito, la orina o las heces?', ayuda: '' },
  { id: 'somnolencia', pregunta: '¿Estás muy somnoliento, confundido o irritable?', ayuda: 'En niños: llanto que no se calma o mucho sueño.' },
  { id: 'mareo_al_pararse', pregunta: '¿Te mareas o te desmayas al ponerte de pie?', ayuda: '' },
  { id: 'dificultad_respirar', pregunta: '¿Te cuesta respirar?', ayuda: '' },
]

const SINTOMAS: Pregunta<IdSintoma>[] = [
  { id: 'fiebre', pregunta: '¿Tienes o tuviste fiebre?', ayuda: 'Temperatura de 38 °C o más, o te sentiste con fiebre.' },
  { id: 'cefalea', pregunta: '¿Te duele la cabeza?', ayuda: '' },
  { id: 'dolrretroo', pregunta: '¿Te duele detrás de los ojos?', ayuda: 'Suele empeorar al mover los ojos.' },
  { id: 'malgias', pregunta: '¿Te duelen los músculos?', ayuda: '' },
  { id: 'artralgia', pregunta: '¿Te duelen las articulaciones?', ayuda: 'Rodillas, codos, muñecas, tobillos.' },
  { id: 'erupcionr', pregunta: '¿Tienes manchas o puntos rojos en la piel?', ayuda: '' },
  { id: 'diarrea', pregunta: '¿Tienes diarrea?', ayuda: '' },
]

const MENSAJES = {
  inicio_sintomas: 'Esta herramienta no diagnostica dengue. Según tus respuestas te diremos si es recomendable que te hagas la prueba en un centro de salud.',
  menor_de_edad: 'Si el cuestionario es sobre un niño o niña, debe responderlo un adulto.',
  no_diagnostico: 'Esto no es un diagnóstico. Solo una prueba de laboratorio hecha por personal de salud confirma el dengue.',
  no_aines: 'No tomes ibuprofeno, naproxeno ni aspirina. Para la fiebre, solo acetaminofén y mucho suero oral.',
  urgencias: 'Ve a urgencias ahora. Si no puedes llegar, llama al 123.',
  consulta_hoy: 'Consulta hoy en un centro de salud.',
  consulta_vigila: 'Consulta en un centro de salud y vigila los signos de alarma; si aparece uno, ve a urgencias.',
  recomienda_prueba: 'Te recomendamos hacerte la prueba de dengue en un centro de salud.',
  riesgo_no_oficial: 'Es una estimación con datos públicos, no una declaración oficial de brote.',
  consentimiento: 'Acepto compartir mis respuestas de forma anónima para que las entidades de salud vean cuántos casos sospechosos hay en mi zona.',
  modelo_no_disponible: 'No pudimos calcular el riesgo en este teléfono. Abre la app con internet una vez para descargar lo necesario.',
}

const EXPLICACION_AJUSTE: Record<string, string> = {
  embarazo: 'Por estar en embarazo, te recomendamos consultar hoy.',
  menor_1: 'Por ser menor de 1 año, recomendamos consultar hoy.',
  mayor_65: 'Por ser mayor de 65 años, te recomendamos consultar hoy.',
  entorno_3_factores: 'Describiste 3 o más condiciones del entorno que favorecen al mosquito, por eso subimos un nivel.',
  casos_cerca: 'Sabes de casos de dengue cerca, por eso subimos un nivel.',
}

const TEXTOS_FACTORES: Record<string, string> = {
  lluvia: 'Lluvias por encima de lo normal en las últimas semanas',
  calor: 'Más calor de lo normal para tu municipio',
  antecedentes: 'Tu municipio ha tenido brotes en los últimos años',
  agua_almacenada: 'Agua guardada en tanques o recipientes',
  cortes_agua: 'Cortes de agua frecuentes',
  llantas: 'Llantas que acumulan agua',
  basura: 'Basura acumulada cerca',
  recipientes: 'Recipientes destapados',
  vegetacion: 'Vegetación con agua quieta',
}

const ENTORNO = ['agua_almacenada', 'cortes_agua', 'llantas', 'basura', 'recipientes', 'vegetacion'] as const

export const VERSION_REGLAS = 'ops-mock'
export const VERSION_PRECAUCIONES = 'prec-mock'
const VERSION_MODELO = 'simulado'

export function preguntasSignosAlarma(): Pregunta<IdSignoAlarma>[] {
  return SIGNOS_ALARMA
}

export function preguntasSintomas(): Pregunta<IdSintoma>[] {
  return SINTOMAS
}

export function mensajes(): typeof MENSAJES {
  return MENSAJES
}

// ---------- Modelos (stubs) ----------

export interface MetaModeloSimulado {
  version: string
  variables: string[]
  entrada_onnx: string
  umbrales: Record<string, number>
}
export interface ModeloSimulado {
  meta: MetaModeloSimulado
  probabilidad(variables: Record<string, number | null | undefined>): Promise<number>
}
export interface FuenteSimulada {
  json(archivo: string): Promise<unknown>
  binario(archivo: string): Promise<Uint8Array>
}

export async function cargarModelo(nombre: 'sintomas' | 'riesgo'): Promise<ModeloSimulado> {
  return {
    meta: { version: `${VERSION_MODELO}-${nombre}`, variables: [], entrada_onnx: 'float_input', umbrales: {} },
    probabilidad: async () => 0.3,
  }
}

export function configurarFuente(_f: FuenteSimulada): void {
  // sin efecto en el simulado
}

// ---------- Síntomas ----------

export function rangoEdad(edad: number | null): RangoEdad | null {
  if (edad === null || Number.isNaN(edad)) return null
  if (edad < 1) return '<1'
  if (edad < 5) return '1-4'
  if (edad < 15) return '5-14'
  if (edad < 45) return '15-44'
  if (edad < 65) return '45-64'
  return '65+'
}

const TIPICOS: IdSintoma[] = ['cefalea', 'dolrretroo', 'malgias', 'artralgia', 'erupcionr']

export async function evaluarSintomas(r: RespuestasSintomas): Promise<ResultadoSintomas> {
  const signos = SIGNOS_ALARMA.map((s) => s.id).filter((id) => (r.alarma[id] ?? 'no') !== 'no')
  const tipicos = TIPICOS.filter((k) => r.sintomas[k] === 'si').length
  const prueba = r.sintomas.fiebre === 'si' && tipicos >= 2
  const base = { signo_alarma: signos.length > 0, signos_activados: signos, recomienda_prueba: prueba, rango_edad: rangoEdad(r.edad), version_reglas: VERSION_REGLAS }

  if (signos.length > 0) {
    return { ...base, nivel: 'urgencias', probabilidad: null, ajuste_regla: null, mensajes: [MENSAJES.urgencias, MENSAJES.no_diagnostico, MENSAJES.no_aines], version_modelo: 'regla-ops' }
  }

  const probabilidad = Math.min(0.9, 0.12 + 0.07 * tipicos + (r.sintomas.diarrea === 'si' ? 0.08 : 0) + ((r.dias_enfermedad ?? 0) >= 4 ? 0.12 : 0) + (r.sintomas.fiebre === 'si' ? 0.1 : 0))
  let ajuste: ResultadoSintomas['ajuste_regla'] = null
  if (r.sexo !== 'm' && (r.embarazo === 'si' || (r.sexo === 'f' && r.embarazo === 'no_se'))) ajuste = 'embarazo'
  else if (r.edad !== null && r.edad < 1) ajuste = 'menor_1'
  else if (r.edad !== null && r.edad > 65) ajuste = 'mayor_65'
  const nivel = probabilidad >= 0.3 || ajuste ? 'consulta_hoy' : 'consulta_vigila'

  const msgs = [MENSAJES[nivel]]
  if (ajuste) msgs.push(EXPLICACION_AJUSTE[ajuste])
  if (prueba) msgs.push(MENSAJES.recomienda_prueba)
  msgs.push(MENSAJES.no_diagnostico, MENSAJES.no_aines)
  return { ...base, nivel, probabilidad, ajuste_regla: ajuste, mensajes: msgs, version_modelo: `${VERSION_MODELO}-sintomas` }
}

// ---------- Lugar ----------

/** Semana epidemiológica del INS (empieza en domingo; la semana 1 tiene al menos 4 días del año). */
export function semanaEpi(fecha: Date): { anio: number; semana: number } {
  const dia = Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
  const inicio = (anio: number) => {
    const ene1 = Date.UTC(anio, 0, 1)
    const d = new Date(ene1).getUTCDay()
    return ene1 + (d <= 3 ? -d : 7 - d) * 86_400_000
  }
  let anio = fecha.getFullYear()
  if (dia >= inicio(anio + 1)) anio += 1
  else if (dia < inicio(anio)) anio -= 1
  return { anio, semana: Math.floor((dia - inicio(anio)) / (7 * 86_400_000)) + 1 }
}

const ORDEN: NivelRiesgo[] = ['bajo', 'medio', 'alto']
const si = (x: Respuesta3 | undefined) => x === 'si'

interface EntradaCatalogo extends Precaucion { cuando?: (r: Partial<RespuestasLugar>) => boolean }
const CATALOGO: EntradaCatalogo[] = [
  { id: 'tanque_lavar_tapar', texto: 'Lava el tanque con cepillo cada semana y mantenlo bien tapado. No lo vacíes si hay cortes de agua.', nivel_minimo: 'bajo', prioridad: 1, fuente: 'simulado', cuando: (r) => si(r.cortes_agua) },
  { id: 'tapar_recipientes_agua', texto: 'Tapa bien los tanques, baldes y recipientes donde guardas agua.', nivel_minimo: 'bajo', prioridad: 1, fuente: 'simulado', cuando: (r) => si(r.agua_almacenada) },
  { id: 'llantas', texto: 'Guarda las llantas bajo techo, perfóralas o llévalas al punto de recolección.', nivel_minimo: 'bajo', prioridad: 2, fuente: 'simulado', cuando: (r) => si(r.llantas) },
  { id: 'recipientes_voltear', texto: 'Voltea o bota los recipientes que acumulan agua de lluvia: tapas, botellas, materas.', nivel_minimo: 'bajo', prioridad: 2, fuente: 'simulado', cuando: (r) => si(r.recipientes) },
  { id: 'basura', texto: 'Saca la basura en bolsas cerradas y no dejes objetos tirados donde se junte agua.', nivel_minimo: 'bajo', prioridad: 3, fuente: 'simulado', cuando: (r) => si(r.basura) },
  { id: 'vegetacion', texto: 'Revisa plantas, bromelias y canaletas: no dejes agua quieta en hojas ni en platos de matas.', nivel_minimo: 'bajo', prioridad: 3, fuente: 'simulado', cuando: (r) => si(r.vegetacion) },
  { id: 'revision_semanal', texto: 'Una vez por semana, recorre tu casa buscando agua quieta y elimínala.', nivel_minimo: 'bajo', prioridad: 2, fuente: 'simulado' },
  { id: 'floreros', texto: 'Cambia el agua de floreros y bebederos de animales cada 2 o 3 días, o usa arena húmeda.', nivel_minimo: 'bajo', prioridad: 3, fuente: 'simulado' },
  { id: 'repelente', texto: 'Usa repelente (el que sea seguro para tu edad) y toldillo al dormir.', nivel_minimo: 'medio', prioridad: 2, fuente: 'simulado' },
  { id: 'manga_larga', texto: 'Usa ropa de manga larga en las horas de más mosquitos (amanecer y atardecer).', nivel_minimo: 'medio', prioridad: 3, fuente: 'simulado' },
  { id: 'mallas', texto: 'Pon mallas en ventanas y puertas si puedes.', nivel_minimo: 'alto', prioridad: 4, fuente: 'simulado' },
  { id: 'avisar_vecinos', texto: 'Avisa a tu vecindario y reporta criaderos o fumigaciones pendientes en la app.', nivel_minimo: 'alto', prioridad: 4, fuente: 'simulado' },
  { id: 'sintomas', texto: 'Si tienes fiebre, haz el cuestionario de síntomas y consulta si te lo recomienda.', nivel_minimo: 'bajo', prioridad: 5, fuente: 'simulado' },
]

export function seleccionarPrecauciones(
  nivel: NivelRiesgo,
  respuestas: Partial<RespuestasLugar>,
  _derivados: Record<string, unknown> = {},
): Precaucion[] {
  const rank = ORDEN.indexOf(nivel)
  const elegibles = CATALOGO.filter((p) => ORDEN.indexOf(p.nivel_minimo) <= rank)
  const aplican = elegibles.filter((p) => p.cuando?.(respuestas))
  const generales = elegibles.filter((p) => !p.cuando)
  return [...aplican, ...generales]
    .sort((a, b) => a.prioridad - b.prioridad)
    .slice(0, 8)
    .map(({ id, texto, nivel_minimo, prioridad, fuente }) => ({ id, texto, nivel_minimo, prioridad, fuente }))
}

function probabilidadBase(paquete: PaqueteMunicipio): number {
  const pred = paquete.prediccion_vigente as { probabilidad?: unknown } | null
  return typeof pred?.probabilidad === 'number' ? pred.probabilidad : 0.3
}

export async function evaluarLugar(
  r: RespuestasLugar,
  paquete: PaqueteMunicipio,
  fecha: Date = new Date(),
): Promise<ResultadoLugar> {
  const { semana } = semanaEpi(fecha)
  const entorno = ENTORNO.filter((k) => r[k] === 'si')
  const clima = (r.lluvia_2s === 'mucha' ? 0.1 : r.lluvia_2s === 'poca' || r.lluvia_2s === 'nada' ? -0.05 : 0) + (r.calor === 'mas' ? 0.05 : 0)
  const probabilidad = Math.round(Math.min(0.95, Math.max(0.02, probabilidadBase(paquete) + clima)) * 10000) / 10000
  const i0 = probabilidad >= 0.6 ? 2 : probabilidad >= 0.3 ? 1 : 0

  const ajustes: string[] = []
  if (entorno.length >= 3) ajustes.push('entorno_3_factores')
  if (r.casos_cerca === 'si') ajustes.push('casos_cerca')
  const nivel = ORDEN[Math.min(2, i0 + ajustes.length)]

  const candidatos: string[] = []
  if (r.lluvia_2s === 'mucha') candidatos.push('lluvia')
  if (r.calor === 'mas') candidatos.push('calor')
  if ((paquete.variables_fijas.anios_con_brote_5 ?? 0) >= 2) candidatos.push('antecedentes')
  const factores = [...candidatos, ...entorno].slice(0, 3).map((variable) => ({ variable, texto: TEXTOS_FACTORES[variable] }))

  const brotes = Math.round(probabilidad * 10)
  return {
    probabilidad,
    nivel_modelo: ORDEN[i0],
    nivel,
    frecuencia: { brotes, de_cada: 10, texto: `${brotes} de cada 10 semanas parecidas terminaron en brote` },
    factores,
    ajustes_reglas: ajustes,
    explicacion_ajustes: ajustes.map((id) => EXPLICACION_AJUSTE[id]),
    precauciones: seleccionarPrecauciones(nivel, r),
    mensajes: [MENSAJES.riesgo_no_oficial],
    semana_epi: semana,
    fecha_dato: paquete.generado_en,
    version_modelo: `${VERSION_MODELO}-riesgo`,
    version_reglas: VERSION_REGLAS,
  }
}
