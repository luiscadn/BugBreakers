/**
 * Motor de conversación de Zancu. Funciona sin internet sobre la base curada de `conocimiento.ts`.
 * Orden de seguridad: 1) signos de alarma → urgencias; 2) pedido de diagnóstico → nunca se diagnostica;
 * 3) riesgo de la zona con los datos del municipio; 4) el modelo de intención (`clasificador.ts`), si está seguro;
 * 5) el tema con más palabras clave; 6) "no sé".
 * Las reglas de 1 a 3 van siempre antes que el modelo. El modelo solo puede sumar avisos de urgencias, nunca quitarlos,
 * y solo elige entre respuestas ya escritas: no genera texto.
 */
import { mensajeFase } from '../logic/seguimiento'
import { mensajes, signosAlarmaCortos } from './reglas'
import { clasificar, UMBRAL_ALARMA, UMBRAL_TEMA } from './clasificador'
import { ALARMA, DIAGNOSTICO, INICIALES, IR, TEMAS, type Accion } from './conocimiento'

export type EstadoZancu = 'quieto' | 'habla' | 'feliz' | 'alerta'

export interface Respuesta {
  tema: string
  textos: string[]
  acciones: Accion[]
  sugerencias: string[]
  estado: EstadoZancu
  /** true si es un signo de alarma (la pantalla lo pinta como urgencia). */
  urgente: boolean
}

export interface Contexto {
  municipio?: string | null
  prediccion?: { nivel: 'bajo' | 'medio' | 'alto'; factores: { texto: string }[] } | null
  /** Día de enfermedad si hay un seguimiento activo de la fase crítica. */
  diaSeguimiento?: number | null
  /** Progreso de la ronda semanal, si existe. */
  ronda?: { hechas: number; total: number; vencida: boolean } | null
}

export interface Opciones {
  /** false deja solo reglas y palabras clave (sirve para medir cuánto aporta el modelo). Por defecto, true. */
  modelo?: boolean
}

/** Minúsculas, sin tildes ni signos: "¿Qué síntomas?" → "que sintomas". */
export function normalizar(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

const NIVEL = { bajo: 'bajo', medio: 'moderado', alto: 'alto' } as const

function riesgoZona(ctx: Contexto): Respuesta {
  const M = mensajes()
  const lugar = ctx.municipio ?? 'tu municipio'
  if (!ctx.prediccion) {
    return {
      tema: 'riesgo_zona',
      textos: [`Todavía no tengo la estimación de ${lugar}. Abre Arca una vez con internet para descargarla.`, 'Mientras tanto, puedes revisar tu casa y tu barrio.'],
      acciones: [IR.lugar], sugerencias: ['¿Dónde te crías?', '¿Cómo me protejo?'], estado: 'habla', urgente: false,
    }
  }
  const f = ctx.prediccion.factores.slice(0, 2).map((x) => x.texto.toLowerCase())
  return {
    tema: 'riesgo_zona',
    textos: [
      `En ${lugar}, el riesgo de brote estimado para las próximas 2 a 4 semanas es ${NIVEL[ctx.prediccion.nivel]}, comparado con los demás municipios del país esta semana.`,
      f.length > 0 ? `Lo que más pesa: ${f.join(' y ')}.` : '',
      `${M.riesgo_no_oficial} Si me cuentas cómo es tu casa, lo ajusto y te doy un plan.`,
    ].filter(Boolean),
    acciones: [IR.lugar, IR.reportar],
    sugerencias: ['¿Dónde te crías?', '¿Cómo me protejo?'],
    estado: ctx.prediccion.nivel === 'alto' ? 'alerta' : 'habla',
    urgente: false,
  }
}

function respuestaAlarma(): Respuesta {
  const M = mensajes()
  return {
    tema: 'alarma',
    textos: [
      'Eso puede ser un signo de alarma del dengue.',
      M.urgencias,
      `Ve también si aparece cualquiera de estos: ${signosAlarmaCortos().map((s) => s.texto.toLowerCase()).join('; ')}.`,
      M.no_aines,
    ],
    acciones: [IR.llamar, IR.centros],
    sugerencias: ['¿Dónde hay un centro de salud?'],
    estado: 'alerta',
    urgente: true,
  }
}

function respuestaDiagnostico(): Respuesta {
  return {
    tema: 'diagnostico',
    textos: [
      'No puedo saber si tienes dengue, y ninguna app puede: eso solo lo confirma una prueba de laboratorio.',
      'Lo que sí puedo es revisar tus síntomas contigo y decirte si conviene hacerte la prueba o consultar hoy.',
      mensajes().no_diagnostico,
    ],
    acciones: [IR.sintomas, IR.centros],
    sugerencias: ['¿Cuáles son los signos de alarma?', '¿Puedo tomar ibuprofeno?'],
    estado: 'habla',
    urgente: false,
  }
}

function respuestaNoSe(): Respuesta {
  return {
    tema: 'no_se',
    textos: ['Uy, eso todavía no lo sé. Soy un mosquito que sabe de dengue: pregúntame por síntomas, criaderos, cómo protegerte o el riesgo de tu zona.'],
    acciones: [],
    sugerencias: INICIALES,
    estado: 'quieto',
    urgente: false,
  }
}

function respuestaTema(tema: (typeof TEMAS)[number]): Respuesta {
  return {
    tema: tema.id, textos: tema.textos, acciones: tema.acciones ?? [], sugerencias: tema.sugerencias ?? INICIALES,
    estado: tema.id === 'saludo' || tema.id === 'gracias' ? 'feliz' : 'habla', urgente: false,
  }
}

export function responder(pregunta: string, ctx: Contexto = {}, opciones: Opciones = {}): Respuesta {
  const t = normalizar(pregunta)

  // 0) Pregunta informativa por los signos de alarma: se listan, con la instrucción de urgencias.
  if (/signos? de alarma|senales de peligro|cuando ir a urgencias|cuando voy a urgencias|se complica/.test(t) && !/(tengo|me |mi hij|mi bebe|estoy)/.test(t)) {
    return {
      tema: 'signos',
      textos: [
        'Estos son los signos de alarma. Si aparece cualquiera, ve a urgencias ese mismo momento:',
        signosAlarmaCortos().map((s) => `• ${s.texto}`).join('\n'),
        'Suelen aparecer entre el día 3 y el 7, cuando baja la fiebre. Un "no sé" cuenta como sí: mejor que te revisen.',
      ],
      acciones: [IR.llamar, IR.sintomas],
      sugerencias: ['¿Cuánto dura?', '¿Puedo tomar ibuprofeno?'],
      estado: 'alerta',
      urgente: false,
    }
  }

  // 1) Seguridad clínica primero: cualquier signo de alarma manda a urgencias.
  if (ALARMA.some((re) => re.test(t))) return respuestaAlarma()

  // 2) Nunca diagnostica.
  if (DIAGNOSTICO.test(t)) return respuestaDiagnostico()

  // 2b) Seguimiento de la fase crítica.
  if (/(que dia|en que dia|cuantos dias llevo|mi seguimiento|seguimiento|fase critica)/.test(t)) {
    if (ctx.diaSeguimiento) {
      const m = mensajeFase(ctx.diaSeguimiento)
      return {
        tema: 'seguimiento', textos: [`${m.titulo}.`, m.texto, ...m.cuidados],
        acciones: [{ tipo: 'ir', a: '/seguimiento', texto: 'Hacer el chequeo de hoy' }],
        sugerencias: ['¿Cuáles son los signos de alarma?', '¿Qué líquidos tomo?'], estado: 'habla', urgente: false,
      }
    }
    return {
      tema: 'seguimiento',
      textos: ['Si tienes fiebre, revisa tus síntomas conmigo y te acompaño día a día en la fase de más cuidado, del día 3 al 7.'],
      acciones: [IR.sintomas], sugerencias: ['¿Cuánto dura?'], estado: 'habla', urgente: false,
    }
  }

  // 2c) Ronda semanal.
  if (/(ronda|lista de la semana|mis tareas|que me falta)/.test(t)) {
    const r = ctx.ronda
    return {
      tema: 'ronda',
      textos: r
        ? [r.vencida ? '¡Toca tu ronda de esta semana! Son 10 minutos.' : `Esta semana llevas ${r.hechas} de ${r.total} acciones.`,
          'Cada semana sin agua quieta es una generación de mosquitos que no nace.']
        : ['Tu ronda es una lista de 10 minutos para hacer cada semana en tu casa. Evalúa tu casa y te la armo.'],
      acciones: [r ? { tipo: 'ir', a: '/ronda', texto: 'Ver mi ronda' } : IR.lugar],
      sugerencias: ['¿Cómo lavo el tanque?', '¿Dónde te crías?'], estado: 'habla', urgente: false,
    }
  }

  // 3) Riesgo de la zona, con los datos del municipio.
  if (/(riesgo|brote|mi zona|mi municipio|mi barrio|como esta|como va|hay dengue|muchos casos|epidemia)/.test(t)) return riesgoZona(ctx)

  // 4) Modelo de intención. Entiende otras formas de decir lo mismo y errores de escritura.
  const intencion = opciones.modelo === false ? null : clasificar(t)
  if (intencion) {
    // Un signo de alarma que las reglas no reconocieron: se prefiere mandar a urgencias de más que de menos.
    if (intencion.pAlarma >= UMBRAL_ALARMA) return respuestaAlarma()
    if (intencion.p >= UMBRAL_TEMA) {
      if (intencion.clase === 'diagnostico') return respuestaDiagnostico()
      if (intencion.clase === 'riesgo_zona') return riesgoZona(ctx)
      if (intencion.clase === 'fuera_de_tema') return respuestaNoSe()
      const tema = TEMAS.find((x) => x.id === intencion.clase)
      if (tema) return respuestaTema(tema)
    }
  }

  // 5) Si el modelo no está seguro: el tema con más palabras clave (las frases largas pesan más).
  let mejor: (typeof TEMAS)[number] | null = null
  let puntos = 0
  for (const tema of TEMAS) {
    const p = tema.claves.reduce((acc, c) => (t.includes(c) ? acc + c.split(' ').length : acc), 0)
    if (p > puntos) { puntos = p; mejor = tema }
  }
  if (mejor) return respuestaTema(mejor)

  // 6) No sabe: lo dice y ofrece caminos.
  return respuestaNoSe()
}
