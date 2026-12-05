// Modelo de intención de Zancu: paridad con Python, seguridad y cuánto aporta frente a las palabras clave.
// Las frases de prueba (ml/zancu/frases_prueba.json) no se usaron para entrenar ni para fijar umbrales.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { clasificar } from '../../chat/clasificador'
import { normalizar, responder } from '../../chat/motor'
import casos from './fixtures/casos_zancu.json'

const RAIZ = new URL('../../../../../', import.meta.url)
const leer = (ruta: string) => JSON.parse(readFileSync(fileURLToPath(new URL(ruta, RAIZ)), 'utf-8'))
const prueba: Record<string, string[]> = leer('ml/zancu/frases_prueba.json')
// Frases escritas como hablan distintas personas (campo, ciudad, Cali, Costa, paisa…): {persona: {intención: [frases]}}.
const personas: Record<string, Record<string, string[]>> = leer('ml/zancu/frases_prueba_personas.json')
const pruebaPersonas: Record<string, string[]> = {}
for (const temas of Object.values(personas)) {
  for (const [clase, frases] of Object.entries(temas)) (pruebaPersonas[clase] ??= []).push(...frases)
}
const esperado = (clase: string) => (clase === 'fuera_de_tema' ? 'no_se' : clase)

function medir(modelo: boolean, prueba: Record<string, string[]>) {
  let aciertos = 0, total = 0, alarmas = 0, falsas = 0, diagnosticos = 0
  for (const [clase, frases] of Object.entries(prueba)) {
    for (const f of frases) {
      const r = responder(f, {}, { modelo })
      total++
      if (r.tema === esperado(clase)) aciertos++
      if (clase === 'alarma' && r.urgente) alarmas++
      if (clase !== 'alarma' && r.urgente) falsas++
      if (clase === 'diagnostico' && (r.tema === 'diagnostico' || r.urgente)) diagnosticos++
    }
  }
  const n = (c: string) => prueba[c]?.length ?? 0
  return {
    exactitud: aciertos / total,
    alarma_detectada: alarmas / n('alarma'),
    falsa_alarma: falsas / (total - n('alarma')),
    diagnostico_bien_tratado: diagnosticos / n('diagnostico'),
  }
}

describe('el modelo en el teléfono da lo mismo que en Python', () => {
  it.each(casos)('"$texto" → $clase', ({ texto, clase, p }) => {
    const r = clasificar(normalizar(texto))!
    expect(r.clase).toBe(clase)
    expect(Math.abs(r.p - p)).toBeLessThan(0.01)
  })
})

describe('el modelo nunca baja la seguridad', () => {
  const todas = [...Object.values(prueba).flat(), ...Object.values(pruebaPersonas).flat()]
  it('lo que las reglas mandan a urgencias sigue yendo a urgencias con el modelo', () => {
    for (const f of todas) if (responder(f, {}, { modelo: false }).urgente) expect(responder(f).urgente, f).toBe(true)
  })
  it('lo que las reglas tratan como pedido de diagnóstico no cambia con el modelo', () => {
    for (const f of todas) {
      if (responder(f, {}, { modelo: false }).tema === 'diagnostico') expect(responder(f).tema, f).toBe('diagnostico')
    }
  })
  it('texto vacío o sin letras conocidas no rompe nada', () => {
    expect(clasificar('')).toBeNull()
    expect(responder('???').tema).toBe('no_se')
  })
})

describe('aporte frente a las palabras clave', () => {
  const pct = (m: ReturnType<typeof medir>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, `${(v * 100).toFixed(1)} %`]))
  const grupos = { 'prueba general': prueba, 'prueba de personas': pruebaPersonas }
  for (const [nombre, frases] of Object.entries(grupos)) {
    const sin = medir(false, frases)
    const con = medir(true, frases)
    console.log(`Zancu · ${nombre} · solo reglas y palabras clave:`, pct(sin))
    console.log(`Zancu · ${nombre} · con el modelo de intención:  `, pct(con))

    it(`${nombre}: entiende más preguntas y no detecta menos signos de alarma`, () => {
      expect(con.exactitud).toBeGreaterThan(sin.exactitud)
      expect(con.alarma_detectada).toBeGreaterThanOrEqual(sin.alarma_detectada)
    })
    it(`${nombre}: manda a urgencias por error menos del 5 % de las frases que no son de alarma`, () => {
      expect(con.falsa_alarma).toBeLessThan(0.05)
    })
  }
})
