// Revisión de textos de la app contra los mensajes obligatorios
// (documento de solución, "Privacidad, anonimato y mensajes de no diagnóstico").
// Si alguien cambia un texto obligatorio en el documento o en reglas_ops.json, este test falla.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import precauciones from '../../logic/data/precauciones.json';
import reglas from '../../logic/data/reglas_ops.json';

const RAIZ = path.resolve(__dirname, '../../../../..');
const APP_SRC = path.resolve(__dirname, '../..');
const DOC = path.join(RAIZ, 'docs', 'Proyecto Dengue · Documento de solución y plan de trabajo.md');

/** Filas de la tabla "Mensajes obligatorios en la app": [dónde, texto sin comillas]. */
function tablaObligatorios(): [string, string][] {
  const md = fs.readFileSync(DOC, 'utf-8');
  const desde = md.indexOf('### Mensajes obligatorios en la app');
  expect(desde, 'falta la sección en el documento de solución').toBeGreaterThan(-1);
  const filas: [string, string][] = [];
  for (const linea of md.slice(desde).split(/\r?\n/).slice(1)) { // CRLF en Windows con autocrlf
    if (linea.startsWith('#')) break;
    const m = linea.match(/^\|\s*(.+?)\s*\|\s*"(.+)"\s*\|$/);
    if (m) filas.push([m[1], m[2]]);
  }
  return filas;
}

/** Todos los textos que ve la persona y que salen de los catálogos. */
function textosCatalogo(): string[] {
  return [
    ...Object.values(reglas.mensajes),
    ...Object.values(reglas.textos_factores),
    ...reglas.signos_alarma.flatMap((s) => [s.pregunta, s.ayuda]),
    ...reglas.sintomas.flatMap((s) => [s.pregunta, s.ayuda]),
    ...reglas.ajustes_sintomas.map((a) => a.explicacion),
    ...reglas.lugar.ajustes.map((a) => a.explicacion),
    ...precauciones.precauciones.map((p) => p.texto),
  ].filter(Boolean);
}

function archivosTsx(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? archivosTsx(p) : e.name.endsWith('.tsx') ? [p] : [];
  });
}

const PANTALLAS = [...archivosTsx(path.join(APP_SRC, 'pages')), ...archivosTsx(path.join(APP_SRC, 'components'))];
const leer = (rel: string) => fs.readFileSync(path.join(APP_SRC, rel), 'utf-8');

// Frases que afirman o insinúan un diagnóstico. "no es un diagnóstico" y "no diagnostica" sí se permiten.
const DIAGNOSTICO = [
  /\b(tienes|tiene|tienen)\s+dengue\b/i,
  /\b(estás|está|estas|esta)\s+(contagiad[oa]|infectad[oa])\b/i,
  /\b(eres|es)\s+positiv[oa]\b/i,
  /\btu\s+diagn[oó]stico\b/i,
  /\bconfirmamos\b/i,
  /\bdengue\s+confirmado\b/i,
];

describe('mensajes obligatorios = documento de solución, palabra por palabra', () => {
  const tabla = tablaObligatorios();

  it('la tabla del documento tiene los 5 mensajes', () => {
    expect(tabla).toHaveLength(5);
  });

  it.each([
    ['inicio_sintomas', 'Inicio del cuestionario de síntomas'],
    ['no_diagnostico', 'Todo resultado'],
    ['no_aines', 'Todo resultado'],
    ['urgencias', 'Resultado urgente'],
    ['riesgo_no_oficial', 'Riesgo de brote'],
  ] as const)('%s es idéntico al del documento (%s)', (clave, donde) => {
    const filas = tabla.filter(([d]) => d === donde).map(([, t]) => t);
    expect(filas).toContain(reglas.mensajes[clave]);
  });
});

describe('ningún texto dice que alguien tiene dengue', () => {
  it.each(textosCatalogo().map((t) => [t]))('catálogo: "%s"', (texto) => {
    for (const re of DIAGNOSTICO) expect(texto).not.toMatch(re);
  });

  it.each(PANTALLAS.map((p) => [path.relative(APP_SRC, p)]))('pantalla: %s', (rel) => {
    const codigo = leer(rel);
    for (const re of DIAGNOSTICO) expect(codigo, `${rel} coincide con ${re}`).not.toMatch(re);
  });
});

describe('medicamentos: ibuprofeno, naproxeno y aspirina solo aparecen para prohibirlos', () => {
  const AINES = /ibuprofeno|naproxeno|aspirina/i;
  const PROHIBE = /\bno\s+(tomes|le\s+des|des|tome)\b/i;

  it.each(textosCatalogo().filter((t) => AINES.test(t)).map((t) => [t]))('"%s"', (texto) => {
    expect(texto).toMatch(PROHIBE);
  });

  it('el mensaje de AINES recomienda acetaminofén y suero oral', () => {
    expect(reglas.mensajes.no_aines).toMatch(/acetaminof[eé]n/i);
    expect(reglas.mensajes.no_aines).toMatch(/suero oral/i);
  });
});

// Pantallas de Juan José (feature/app-pantallas): copian los textos en components/Avisos.tsx.
// Mientras su rama no esté en develop, estas pruebas se saltan; después vigilan que no cambien la redacción.
const AVISOS = path.join(APP_SRC, 'components', 'Avisos.tsx');
const hayAvisos = fs.existsSync(AVISOS);
const pantalla = (rel: string) => (fs.existsSync(path.join(APP_SRC, rel)) ? leer(rel) : null);

describe.skipIf(!hayAvisos)('pantallas: textos obligatorios idénticos al catálogo', () => {
  it.each([
    ['inicio_sintomas'], ['no_diagnostico'], ['no_aines'], ['urgencias'], ['riesgo_no_oficial'],
  ] as const)('components/Avisos.tsx trae "%s" sin cambios', (clave) => {
    expect(fs.readFileSync(AVISOS, 'utf-8')).toContain(reglas.mensajes[clave]);
  });

  it('inicio de síntomas muestra el aviso de no diagnóstico', () => {
    const s = pantalla('pages/sintomas/IntroSintomas.tsx');
    if (s) expect(s).toContain('TEXTOS.inicioSintomas');
  });

  it('resultado de síntomas: no diagnóstico, no AINES y botón al 123', () => {
    const s = pantalla('pages/sintomas/ResultadoSintomas.tsx');
    if (!s) return;
    expect(s).toMatch(/noDiagnostico/);
    expect(s).toMatch(/noIbuprofeno/);
    expect(s).toContain('tel:123');
  });

  it('resultado del lugar: riesgo no oficial, no diagnóstico y no AINES', () => {
    const s = pantalla('pages/lugar/ResultadoLugar.tsx');
    if (!s) return;
    for (const k of ['estimacion', 'noDiagnostico', 'noIbuprofeno']) expect(s).toContain(k);
  });
});

describe('lenguaje claro', () => {
  it('ninguna pregunta ni precaución pasa de 140 caracteres', () => {
    for (const t of textosCatalogo().filter((x) => !Object.values(reglas.mensajes).includes(x))) {
      expect(t.length, t).toBeLessThanOrEqual(140);
    }
  });

  it('el riesgo se presenta como estimación, nunca como declaración oficial', () => {
    expect(reglas.mensajes.riesgo_no_oficial).toMatch(/no una declaraci[oó]n oficial/);
  });
});
