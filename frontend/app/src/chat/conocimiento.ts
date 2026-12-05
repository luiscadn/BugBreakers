/**
 * Lo que sabe Zancu. Fuentes: OPS/OMS (Dengue: guías para la atención de enfermos en la Región de las Américas,
 * 2.ª ed., 2016) y MinSalud (Estrategia de Gestión Integrada para arbovirosis). Textos cortos, en lenguaje claro.
 * Reglas: nunca diagnostica, nunca recomienda ibuprofeno, naproxeno ni aspirina, y ante un signo de alarma manda a urgencias.
 * Los mensajes obligatorios salen de reglas_ops.json (mensajes() en chat/reglas.ts) para que sean idénticos en toda la app.
 */
import { mensajes } from './reglas'

export type Accion =
  | { tipo: 'ir'; a: string; texto: string }
  | { tipo: 'llamar'; a: string; texto: string }

export interface Tema {
  id: string
  /** Palabras o frases (sin tildes, en minúscula) que activan el tema. Las frases largas pesan más. */
  claves: string[]
  textos: string[]
  acciones?: Accion[]
  sugerencias?: string[]
}

const M = mensajes()

export const IR = {
  sintomas: { tipo: 'ir', a: '/sintomas', texto: 'Revisar mis síntomas' },
  lugar: { tipo: 'ir', a: '/lugar', texto: 'Evaluar mi casa y mi barrio' },
  centros: { tipo: 'ir', a: '/centros', texto: 'Ver centros de salud' },
  reportar: { tipo: 'ir', a: '/reportar', texto: 'Reportar en mi zona' },
  llamar: { tipo: 'llamar', a: 'tel:123', texto: 'Llamar al 123' },
} as const satisfies Record<string, Accion>

/** Preguntas para empezar (también son las respuestas rápidas por defecto). */
export const INICIALES = ['¿Cómo está el riesgo en mi zona?', '¿Qué síntomas da el dengue?', '¿Dónde te crías?', '¿Puedo tomar ibuprofeno?']

export const TEMAS: Tema[] = [
  {
    id: 'saludo',
    claves: ['hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'quien eres', 'como te llamas', 'que eres', 'hey', 'zancu'],
    textos: [
      '¡Hola! Soy Zancu, un Aedes aegypti. Sí, el mosquito que transmite el dengue.',
      'Raro, ¿cierto? Pero nadie sabe mejor que yo cómo vivo y dónde me crío. Te lo cuento para que no me dejes vivir cerca de tu casa.',
    ],
    sugerencias: INICIALES,
  },
  {
    id: 'que_es',
    claves: ['que es el dengue', 'que es dengue', 'dengue es', 'enfermedad', 'virus', 'que causa'],
    textos: [
      'El dengue es una enfermedad causada por un virus. Lo transmitimos las hembras de mi especie cuando picamos.',
      'La mayoría de personas se recupera en una semana, pero algunas se complican. Consultar a tiempo salva vidas.',
    ],
    acciones: [IR.sintomas],
    sugerencias: ['¿Qué síntomas da el dengue?', '¿Cómo se transmite?', '¿Cuánto dura?'],
  },
  {
    id: 'sintomas',
    claves: ['sintoma', 'sintomas', 'senales', 'que se siente', 'como se si', 'como saber', 'fiebre', 'dolor de cabeza', 'detras de los ojos', 'manchas', 'dolor de huesos', 'cuerpo cortado'],
    textos: [
      'Lo típico es fiebre alta que empieza de repente, con dos o más de estos: dolor de cabeza, dolor detrás de los ojos, dolor de músculos o articulaciones, manchas rojas en la piel o náuseas.',
      'Si tienes fiebre, revisa tus síntomas conmigo en menos de 2 minutos. ' + M.no_diagnostico,
    ],
    acciones: [IR.sintomas],
    sugerencias: ['¿Cuáles son los signos de alarma?', '¿Puedo tomar ibuprofeno?', '¿Cuánto dura?'],
  },
  {
    id: 'medicamentos',
    claves: ['ibuprofeno', 'aspirina', 'naproxeno', 'acetaminofen', 'pastilla', 'medicina', 'medicamento', 'remedio', 'que tomo', 'que puedo tomar', 'antibiotico', 'diclofenaco', 'dolex', 'advil'],
    textos: [
      M.no_aines,
      'Esos medicamentos pueden aumentar el riesgo de sangrado si es dengue. Los antibióticos no sirven contra el virus. No te automediques y consulta.',
    ],
    acciones: [IR.sintomas, IR.centros],
    sugerencias: ['¿Qué líquidos tomo?', '¿Cuáles son los signos de alarma?'],
  },
  {
    id: 'hidratacion',
    claves: ['suero', 'liquido', 'liquidos', 'hidrat', 'que como', 'comer', 'alimentacion', 'tomar agua', 'jugo'],
    textos: [
      'Mucho líquido: suero oral, agua, jugos naturales, sopas. Poquito y seguido, aunque no tengas sed.',
      'Si casi no orinas, no puedes retener líquidos o vomitas mucho, ve a urgencias.',
    ],
    acciones: [IR.centros],
    sugerencias: ['¿Puedo tomar ibuprofeno?', '¿Cuánto dura?'],
  },
  {
    id: 'transmision',
    claves: ['transmite', 'contagia', 'contagio', 'se pega', 'persona a persona', 'picadura', 'como se da', 'como da'],
    textos: [
      'Solo las hembras picamos: necesitamos sangre para nuestros huevos. Si pico a alguien con el virus, después puedo pasarlo a otra persona.',
      'El dengue no se pega por tocar, abrazar ni toser. Si en tu casa a alguien le confirmaron dengue, que duerma con toldillo para que no lo piquemos y lo llevemos a otros.',
    ],
    sugerencias: ['¿A qué hora picas?', '¿Dónde te crías?', '¿Cómo me protejo?'],
  },
  {
    id: 'horario',
    claves: ['a que hora', 'cuando pica', 'cuando picas', 'de noche', 'de dia', 'horario', 'a que horas'],
    textos: [
      'Pico de día, sobre todo temprano en la mañana y al final de la tarde. También dentro de la casa y en lugares con sombra.',
      'Por eso el repelente y la manga larga sirven más a esas horas, y el toldillo en las siestas.',
    ],
    sugerencias: ['¿Cómo me protejo?', '¿Dónde te crías?'],
  },
  {
    id: 'criaderos',
    claves: ['criadero', 'crias', 'se cria', 'te crias', 'huevo', 'larva', 'agua quieta', 'agua estancada', 'llanta', 'florero', 'matera', 'balde', 'alberca', 'caneca', 'donde vives', 'donde nace'],
    textos: [
      'Pongo mis huevos en agua limpia y quieta: tanques, albercas, baldes, llantas, floreros, materas, botellas y canaletas.',
      'Mis huevos quedan pegados a las paredes del recipiente y aguantan hasta un año secos. Vaciar no basta: hay que cepillar por dentro.',
      'La regla es: lava, tapa, voltea y bota. Una vez por semana, que es lo que tardo en pasar de huevo a mosquito.',
    ],
    acciones: [IR.lugar, IR.reportar],
    sugerencias: ['¿Cómo lavo el tanque?', '¿Cómo me protejo?', '¿Cómo está el riesgo en mi zona?'],
  },
  {
    id: 'tanque',
    claves: ['lavo el tanque', 'lavar el tanque', 'lavar tanque', 'cepill', 'limpiar el tanque', 'clorar', 'alberca', 'cortes de agua', 'se va el agua'],
    textos: [
      'Una vez por semana: vacía el tanque, cepilla las paredes por dentro (ahí quedan mis huevos), enjuaga y tápalo bien.',
      'Si hay cortes de agua y lo necesitas lleno, no lo vacíes: cepíllalo por dentro y mantenlo bien tapado.',
    ],
    acciones: [IR.lugar],
    sugerencias: ['¿Dónde te crías?', '¿Cómo me protejo?'],
  },
  {
    id: 'proteccion',
    claves: ['repelente', 'toldillo', 'mosquitero', 'anjeo', 'malla', 'proteg', 'evitar', 'prevenir', 'prevencion', 'cuidarme', 'que no me piques', 'ropa'],
    textos: [
      'Para que no te pique: repelente en la piel expuesta, ropa de manga larga al amanecer y al atardecer, anjeo en puertas y ventanas, y toldillo para dormir, también en las siestas de bebés y enfermos.',
      'Pero lo que más me duele es que acaben con mi criadero. Sin agua quieta, no hay mosquitos.',
    ],
    acciones: [IR.lugar],
    sugerencias: ['¿Dónde te crías?', '¿A qué hora picas?'],
  },
  {
    id: 'embarazo',
    claves: ['embarazada', 'embarazo', 'gestante', 'en embarazo'],
    textos: [
      'Si estás en embarazo y tienes fiebre, consulta hoy mismo en un centro de salud. En el embarazo el dengue se puede complicar.',
      M.no_aines,
    ],
    acciones: [IR.centros, IR.sintomas],
    sugerencias: ['¿Cuáles son los signos de alarma?', '¿Qué líquidos tomo?'],
  },
  {
    id: 'ninos',
    claves: ['nino', 'nina', 'ninos', 'bebe', 'hijo', 'hija', 'menor', 'chiquito', 'pelado'],
    textos: [
      'Los bebés y los niños se pueden complicar rápido. Si un niño tiene fiebre, vigílalo de cerca y dale mucho líquido.',
      'Ve a urgencias si llora sin calmarse, tiene mucho sueño, vomita, no recibe líquidos o casi no orina. ' + M.menor_de_edad,
    ],
    acciones: [IR.sintomas, IR.centros],
    sugerencias: ['¿Cuáles son los signos de alarma?', '¿Qué líquidos tomo?'],
  },
  {
    id: 'duracion',
    claves: ['cuanto dura', 'cuantos dias', 'se cura', 'cuando mejora', 'baja la fiebre', 'se quita', 'recuper', 'fase critica'],
    textos: [
      'Suele durar unos 7 días. Ojo: el momento de más cuidado es entre el día 3 y el 7, justo cuando baja la fiebre. Ahí es cuando puede complicarse.',
      'Si en esos días aparece un signo de alarma, ve a urgencias aunque ya no tengas fiebre.',
    ],
    sugerencias: ['¿Cuáles son los signos de alarma?', '¿Qué líquidos tomo?'],
  },
  {
    id: 'segunda_vez',
    claves: ['otra vez', 'dos veces', 'de nuevo', 'segunda vez', 'repetir', 'volver a dar', 'ya me dio'],
    textos: [
      'Sí. Hay cuatro tipos de virus del dengue, así que te puede dar hasta cuatro veces. La segunda vez puede ser más grave.',
      'Aunque ya te haya dado, sigue cuidándote.',
    ],
    sugerencias: ['¿Cómo me protejo?', '¿Cuáles son los signos de alarma?'],
  },
  {
    id: 'vacuna',
    claves: ['vacuna', 'vacunar', 'vacunarme', 'inyeccion'],
    textos: [
      'Existen vacunas contra el dengue, pero no son para todas las personas: depende de la edad y de lo que indique el Ministerio de Salud.',
      'Pregunta en tu centro de salud si aplica para ti. Mientras tanto, lo que más protege es acabar con los criaderos.',
    ],
    acciones: [IR.centros],
    sugerencias: ['¿Dónde te crías?', '¿Cómo me protejo?'],
  },
  {
    id: 'centros',
    claves: ['hospital', 'centro de salud', 'donde voy', 'donde consulto', 'clinica', 'puesto de salud', 'eps', 'medico', 'doctor', 'donde me hago la prueba'],
    textos: ['Te muestro los centros de salud de tu municipio, del más cercano al más lejano, con cómo llegar. La lista funciona sin internet.'],
    acciones: [IR.centros, IR.llamar],
    sugerencias: ['¿Cuáles son los signos de alarma?'],
  },
  {
    id: 'reportar',
    claves: ['reportar', 'denunciar', 'avisar', 'fumig', 'lote', 'vecino', 'basurero'],
    textos: [
      'Si ves un criadero, personas enfermas o hace falta fumigar, repórtalo. Es anónimo y la secretaría de salud lo ve en su mapa para decidir dónde actuar.',
    ],
    acciones: [IR.reportar],
    sugerencias: ['¿Dónde te crías?', '¿Cómo está el riesgo en mi zona?'],
  },
  {
    id: 'privacidad',
    claves: ['datos', 'privacidad', 'anonimo', 'mi nombre', 'quien ve', 'quien sabe', 'seguro', 'cedula', 'documento'],
    textos: [
      'Arca no te pide nombre, documento, teléfono ni dirección. Lo que respondes se queda en tu teléfono.',
      'Solo se envía si tú marcas la casilla para compartir, y va anónimo, con tu zona aproximada de 1 km.',
    ],
    sugerencias: ['¿Cómo funciona Arca?'],
  },
  {
    id: 'app',
    claves: ['como funciona', 'arca', 'modelo', 'inteligencia artificial', 'prediccion', 'de donde sacan', 'como calculan', 'es confiable', 'datos de donde'],
    textos: [
      'Arca estima el riesgo de brote de tu municipio con datos públicos: casos del SIVIGILA del Instituto Nacional de Salud, clima de la NASA y calidad del agua.',
      M.riesgo_no_oficial,
      'Para los síntomas, primero aplico las reglas de la OPS. Yo nunca diagnostico: te digo si conviene consultar o hacerte la prueba.',
    ],
    sugerencias: ['¿Cómo está el riesgo en mi zona?', '¿Qué síntomas da el dengue?'],
  },
  {
    id: 'emergencia',
    claves: ['123', 'ambulancia', 'emergencia', 'urgente', 'urgencias'],
    textos: [M.urgencias, 'El 123 funciona aunque no tengas datos ni saldo.'],
    acciones: [IR.llamar, IR.centros],
  },
  {
    id: 'gracias',
    claves: ['gracias', 'chao', 'adios', 'listo', 'ok', 'vale', 'perfecto', 'bueno'],
    textos: ['¡Con gusto! Y ya sabes: lava, tapa, voltea y bota. Así no me dejas vivir cerca.'],
    sugerencias: INICIALES,
  },
]

/** Signos de alarma escritos como los diría la gente. Cualquiera manda a urgencias. */
export const ALARMA: RegExp[] = [
  /sangr/, /encias/, /vomit/, /trasbock/, /desmay/, /mare/, /respir/, /ahog/, /no puedo tomar/,
  /dolor (fuerte )?(de |en (el |la )?)?(estomago|barriga|abdomen|panza)/, /(estomago|barriga|abdomen|panza).{0,20}(duele|dolor)/, /(duele|dolor).{0,20}(estomago|barriga|abdomen|panza)/,
  /somnolien/, /mucho sueno/, /no (se )?despierta/, /confundid/, /convuls/, /orina poco|casi no orin|no orina/, /piel fria|manos frias/,
]

/** Preguntas que piden un diagnóstico: nunca se responden con sí o no. */
export const DIAGNOSTICO = /(tengo|tendre|tendra|tiene|sera|seria|es) (el |un )?dengue|me dio dengue|estoy contagiad|como se si tengo|tengo los sintomas|me hago la prueba/
