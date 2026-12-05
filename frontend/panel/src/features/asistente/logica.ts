/**
 * Asistente del panel: Repe (el repelente), para entidades. Zancu (el mosquito) queda en la app. Responde sin internet extra y sin generar texto.
 *
 * Orden (el mismo principio de seguridad que en la app):
 * 1) Zancu (frontend/app/src/chat): si detecta un signo de alarma o un pedido de diagnóstico, manda su respuesta.
 * 2) Preguntas del panel, con los datos que ya cargó el mapa: un municipio por nombre, prioridad, casos, reportes,
 *    el modelo, cómo leer el mapa, qué hacer y exportar. Una entidad solo ve sus municipios.
 * 3) Lo demás sobre dengue (síntomas, criaderos, transmisión…) lo responde Zancu, con su modelo de intención y sus
 *    textos de la app, rotulado como «lo que Zancu le explica a la ciudadanía».
 */
import { normalizar, responder } from '@app/chat/motor'
import { CANAL_ENDEMICO, esPropio, type Municipio } from '../ranking-mapa/logica'
import { nombreTitulo } from '../ranking-mapa/datosMapa'

export interface Enlace { a: string; texto: string }

export interface Mensaje {
  textos: string[]
  sugerencias: string[]
  enlaces: Enlace[]
  urgente: boolean
  /** panel: datos del panel; zancu: base de conocimiento de la app. */
  fuente: 'panel' | 'zancu'
}

export interface ModeloPanel {
  version: string | null
  anio: number | null
  semana: number | null
  conectado?: boolean
  metricas: Record<string, number>
}

export interface DatosPanel {
  municipios: Municipio[]
  /** Municipios de la entidad; null = administrador (todo el país). */
  propios: Set<string> | null
  modelo?: ModeloPanel
  /** Reportes en estado «recibido», si ya se cargaron. */
  porRevisar?: number
}

export const SUGERENCIAS = ['¿Dónde intervengo primero?', '¿Qué tan confiable es el modelo?', '¿Cuántos reportes faltan por revisar?', '¿Qué hago si hay brote?']

const fmt = (n: number | null | undefined) => (n == null ? '–' : new Intl.NumberFormat('es-CO').format(n))
const pct = (p: number | null | undefined) => (p == null ? 'sin predicción' : `${Math.round(p * 100)} %`)
const coma = (x: number | undefined) => (x == null ? '–' : x.toFixed(2).replace('.', ','))
const NIVEL = { alto: 'alto', medio: 'moderado', bajo: 'bajo', sin_datos: 'sin predicción' } as const
const tiene = (t: string, claves: string[]) => claves.some((c) => ` ${t} `.includes(` ${c} `))

const panel = (textos: string[], enlaces: Enlace[] = [], sugerencias = SUGERENCIAS): Mensaje =>
  ({ textos, enlaces, sugerencias, urgente: false, fuente: 'panel' })

/**
 * Municipio nombrado en la pregunta: el nombre más largo que aparece como palabras completas. Los nombres de 4 letras
 * o menos (Toca, Une, Cota…) solo cuentan si se escribieron con mayúscula, porque también son palabras comunes.
 * Con nombres repetidos (La Unión, Granada…), el de más casos del año.
 */
export function buscarMunicipio(pregunta: string, municipios: Municipio[]): Municipio | undefined {
  const t = ` ${normalizar(pregunta)} `
  let mejor: Municipio | undefined
  let largo = 0
  for (const m of municipios) {
    const n = normalizar(m.nombre)
    if (!n || !t.includes(` ${n} `)) continue
    if (n.length <= 4 && !new RegExp(`(^|[^\\p{L}])${m.nombre.charAt(0).toLocaleUpperCase('es')}`, 'u').test(pregunta)) continue
    const casos = (x?: Municipio) => x?.observado.casos_anio ?? 0
    if (n.length > largo || (n.length === largo && casos(m) > casos(mejor))) {
      mejor = m
      largo = n.length
    }
  }
  return mejor
}

function ficha(m: Municipio, datos: DatosPanel): Mensaje {
  const nombre = `${nombreTitulo(m.nombre)} (${nombreTitulo(m.departamento)})`
  if (!esPropio(m.cod, datos.propios)) {
    return panel([`${nombre} no está entre tus municipios. Pregúntame por uno de los tuyos o pide la lista de prioridad.`])
  }
  const o = m.observado
  const textos = [
    `${nombre}: ${fmt(o.casos_anio)} casos notificados en el último año con datos y ${fmt(o.casos_4s)} en las últimas 4 semanas publicadas.`,
    m.modelo.probabilidad != null
      ? `El modelo estima ${pct(m.modelo.probabilidad)} de probabilidad de brote en 2 a 4 semanas: riesgo ${NIVEL[m.modelo.nivel]}. Es una estimación, no un brote declarado.`
      : 'El modelo no tiene predicción para este municipio (el conectado cubre los municipios con más casos).',
  ]
  if (o.semanas_sobre_canal_4s) textos.push(`Superó su canal endémico en ${o.semanas_sobre_canal_4s} de las últimas 4 semanas publicadas.`)
  if (o.anios_con_brote_5 != null) textos.push(`Tuvo brote en ${o.anios_con_brote_5} de los últimos 5 años.`)
  return panel(textos, [{ a: `/municipio/${m.cod}`, texto: 'Ver la serie del municipio' }],
    ['¿Dónde intervengo primero?', '¿Qué hago si hay brote?', '¿Qué tan confiable es el modelo?'])
}

function prioridad(datos: DatosPanel, porCasos: boolean): Mensaje {
  const mios = datos.municipios.filter((m) => esPropio(m.cod, datos.propios))
  const conModelo = mios.filter((m) => m.modelo.probabilidad != null)
  const usarModelo = !porCasos && conModelo.length > 0
  const lista = (usarModelo ? conModelo : mios)
    .slice()
    .sort((a, b) => usarModelo
      ? (b.modelo.probabilidad ?? 0) - (a.modelo.probabilidad ?? 0)
      : (b.observado.casos_anio ?? 0) - (a.observado.casos_anio ?? 0))
    .slice(0, 5)
  if (!lista.length) return panel(['Todavía no tengo los datos del mapa. Espera a que cargue e intenta de nuevo.'])
  const ambito = datos.propios ? 'tus municipios' : 'el país'
  const filas = lista.map((m, i) => `${i + 1}. ${nombreTitulo(m.nombre)}${datos.propios ? '' : ` (${nombreTitulo(m.departamento)})`}: ${usarModelo
    ? `${pct(m.modelo.probabilidad)} · ${NIVEL[m.modelo.nivel]}`
    : `${fmt(m.observado.casos_anio)} casos`}`)
  const cab = usarModelo
    ? `Por probabilidad de brote en 2 a 4 semanas, en ${ambito} van primero:`
    : `Por casos notificados en el último año, en ${ambito} van primero:`
  const textos = [cab, filas.join('\n')]
  if (usarModelo) textos.push('Cruza esta lista con los reportes de la comunidad antes de mover brigadas.')
  else if (!porCasos) textos.push('Ninguno de tus municipios tiene predicción del modelo; por eso ordeno por casos.')
  return panel(textos, [{ a: '/resumen', texto: 'Abrir el mapa' }, { a: '/reportes', texto: 'Ver reportes' }],
    lista.slice(0, 2).map((m) => `¿Cómo está ${nombreTitulo(m.nombre)}?`).concat('¿Qué hago si hay brote?'))
}

function modelo(datos: DatosPanel): Mensaje {
  const md = datos.modelo
  if (!md?.version) return panel(['Todavía no hay predicción del modelo cargada.'])
  const m = md.metricas
  const supera = (m.F1 ?? 0) > CANAL_ENDEMICO.F1
  const textos = [
    `El mapa usa el Modelo A${md.conectado ? ' conectado' : ''} ${md.version}, emitido en la semana ${md.semana} de ${md.anio}. Estima si un municipio tendrá brote en 2 a 4 semanas.`,
    `En la prueba 2023–2024: F1 ${coma(m.F1)} (el canal endémico, que es lo que se usa hoy, da ${coma(CANAL_ENDEMICO.F1)}), precisión ${coma(m['precisión'])} y sensibilidad ${coma(m.recall)}. ${supera ? 'Le gana al canal endémico y avisa antes de que el brote empiece.' : 'No le gana al canal endémico: úsalo para ordenar, no para declarar.'}`,
  ]
  if (m['falsas alarmas (%)'] != null) textos.push(`Dónde falla: cerca de ${Math.round(m['falsas alarmas (%)'])} % de sus alertas no terminan en brote.`)
  if (md.conectado) textos.push(`Necesita los casos de hace 2 semanas y el SIVIGILA abierto llega a ${md.anio}: por eso su última predicción es la de la semana ${md.semana} de ${md.anio}, y cubre los municipios con más casos.`)
  return panel(textos, [], ['¿Dónde intervengo primero?', '¿Cómo leo el mapa?'])
}

const MAPA = panel([
  'El mapa tiene dos vistas. «Datos reales» son casos notificados al SIVIGILA; «Predicción» es la estimación del modelo, nunca un caso.',
  'En «Predicción», rojo es riesgo alto, amarillo moderado, verde bajo y gris sin predicción. «Riesgo comparado» reparte la probabilidad en tercios, para ordenar cuando casi todo sale igual.',
  'El canal endémico es lo normal de cada semana según los 5 años anteriores: superarlo es como se declara brote hoy. Haz clic en un municipio para ver su ficha.',
], [{ a: '/resumen', texto: 'Abrir el mapa' }])

const ACCIONES = panel([
  'Orientación general de la Estrategia de Gestión Integrada para arbovirosis (MinSalud) y de la OPS. La decisión la toma la autoridad sanitaria con el protocolo del INS.',
  '1. Con la comunidad: jornadas para eliminar criaderos (tanques, llantas, canaletas, floreros) y revisar los reportes de la app.\n2. Vigilancia: búsqueda activa de personas con fiebre y confirmación por laboratorio.\n3. Atención: alistar la red para el manejo clínico (hidratación, signos de alarma, sin AINE) y la remisión de casos graves.\n4. Comunicación del riesgo: mensajes claros sobre criaderos y cuándo ir a urgencias.\n5. Control químico focalizado donde haya transmisión confirmada, según el protocolo.',
], [{ a: '/reportes', texto: 'Ver reportes de la comunidad' }], ['¿Dónde intervengo primero?', '¿Cuántos reportes faltan por revisar?'])

const AYUDA = panel([
  'Hola, soy Repe, el asistente del panel. Te respondo con los datos del mapa: prioridad de municipios, la ficha de un municipio («¿Cómo está Tuluá?»), reportes, qué tan confiable es el modelo y cómo leer el mapa.',
  'También sé de dengue: síntomas, criaderos y transmisión, con las mismas respuestas que doy a la ciudadanía en la app. Nunca hago diagnósticos.',
])

export function responderPanel(pregunta: string, datos: DatosPanel): Mensaje {
  const t = normalizar(pregunta)
  const zancu = responder(pregunta)
  const deZancu = (encabezado: boolean): Mensaje => ({
    textos: encabezado ? ['Esto es lo que Zancu, el asistente de la app, le explica a la ciudadanía:', ...zancu.textos] : zancu.textos,
    // Las acciones «ir a…» son pantallas de la app; en el panel solo queda llamar al 123.
    enlaces: zancu.acciones.filter((x) => x.tipo === 'llamar').map((x) => ({ a: x.a, texto: x.texto })),
    sugerencias: SUGERENCIAS,
    urgente: zancu.urgente,
    fuente: 'zancu',
  })
  // 1) Seguridad primero.
  if (zancu.urgente || zancu.tema === 'diagnostico') return deZancu(false)
  if (!t) return AYUDA

  // 2) Preguntas del panel.
  const m = buscarMunicipio(pregunta, datos.municipios)
  if (m) return ficha(m, datos)
  if (tiene(t, ['reporte', 'reportes', 'pendiente', 'pendientes', 'revisar', 'denuncias'])) {
    return panel([datos.porRevisar == null
      ? 'Todavía no tengo el conteo de reportes. Ábrelos en la pestaña Reportes.'
      : `Hay ${fmt(datos.porRevisar)} reportes de la comunidad por revisar${datos.propios ? ' en tus municipios' : ''}. Verifícalos y márcalos como atendidos o descartados para que la app le muestre el estado a quien reportó.`],
    [{ a: '/reportes', texto: 'Ir a Reportes' }])
  }
  if (tiene(t, ['modelo', 'confiable', 'fiable', 'confianza', 'metrica', 'metricas', 'precision', 'exactitud', 'acierta', 'falla', 'f1'])) return modelo(datos)
  if (tiene(t, ['que hago', 'que hacer', 'intervenir', 'intervencion', 'fumigar', 'fumigacion', 'brigada', 'brigadas', 'acciones', 'plan', 'control', 'si hay brote'])) return ACCIONES
  const porCasos = tiene(t, ['mas casos', 'mayor numero de casos'])
  // «dónde» solo con intervenir/actuar: «¿dónde te crías?» es de Zancu.
  if (porCasos || tiene(t, ['prioridad', 'priorizar', 'primero', 'mas riesgo', 'mayor riesgo', 'ranking', 'donde intervengo', 'donde intervenir', 'donde actuar', 'peor', 'riesgo'])) return prioridad(datos, porCasos)
  if (tiene(t, ['mapa', 'leer', 'leo', 'colores', 'color', 'comparado', 'tercios', 'canal', 'endemico', 'leyenda'])) return MAPA
  if (tiene(t, ['exportar', 'descargar', 'csv', 'informe', 'excel'])) {
    return panel(['En Exportar descargas el informe en CSV, con las columnas «real_» (casos notificados) separadas de «modelo_» (estimación).'], [{ a: '/exportar', texto: 'Ir a Exportar' }])
  }
  if (tiene(t, ['hola', 'buenas', 'ayuda', 'que puedes', 'que sabes', 'quien eres'])) return AYUDA

  // 3) Conocimiento de dengue de Zancu.
  if (!['no_se', 'fuera_de_tema', 'saludo', 'riesgo_zona', 'app', 'privacidad'].includes(zancu.tema)) return deZancu(true)
  return panel(['Eso no lo sé todavía. Puedo ayudarte con la prioridad de tus municipios, la ficha de uno, los reportes, el modelo o el mapa, y con preguntas de dengue.'])
}
