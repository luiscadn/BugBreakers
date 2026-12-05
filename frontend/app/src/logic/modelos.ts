// Carga y ejecución de los modelos ONNX en el teléfono (onnxruntime-web, sin internet).
// Formato de los archivos: documento de solución, "Exportación y uso de los modelos".
import { ModeloNoDisponible } from './tipos';

// onnxruntime-web pesa: se importa solo cuando hace falta calcular (no al abrir la app).
type Ort = typeof import('onnxruntime-web');
let ortCargado: Promise<Ort> | null = null;
function cargarOrt(): Promise<Ort> {
  if (!ortCargado) {
    ortCargado = import('onnxruntime-web').then((ort) => {
      // Sin hilos: Render no envía las cabeceras COOP/COEP que exige SharedArrayBuffer.
      ort.env.wasm.numThreads = 1;
      return ort;
    });
    ortCargado.catch(() => { ortCargado = null; });
  }
  return ortCargado;
}

export type NombreModelo = 'sintomas' | 'riesgo';

export interface MetaModelo {
  version: string;
  variables: string[];
  entrada_onnx: string;
  umbrales: Record<string, number>;
  importancias?: Record<string, number>;
  /** Así lo exporta Carol (modelo_riesgo.json, modelo_sintomas.json). */
  importancia?: Record<string, number>;
  [k: string]: unknown;
}

export interface Modelo {
  meta: MetaModelo;
  /** Probabilidad de la clase 1. Faltantes o null → NaN ("no sé"; el modelo los rellena). */
  probabilidad(variables: Record<string, number | null | undefined>): Promise<number>;
}

/** De dónde se leen los archivos. En el navegador: `/modelos/` (public/, precacheado por la PWA). */
export type Fuente = {
  json(archivo: string): Promise<MetaModelo>;
  binario(archivo: string): Promise<Uint8Array>;
};

const base = (): string => {
  const b = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${b.replace(/\/$/, '')}/modelos/`;
};

const fuenteNavegador: Fuente = {
  async json(archivo) {
    const r = await fetch(base() + archivo);
    if (!r.ok) throw new Error(`${archivo}: HTTP ${r.status}`);
    return r.json();
  },
  async binario(archivo) {
    const r = await fetch(base() + archivo);
    if (!r.ok) throw new Error(`${archivo}: HTTP ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  },
};

let fuente: Fuente = fuenteNavegador;
const cache = new Map<NombreModelo, Promise<Modelo>>();

/** Para pruebas (Vitest lee del disco) o para que Luis cambie a IndexedDB. Limpia la caché. */
export function configurarFuente(f: Fuente): void {
  fuente = f;
  cache.clear();
}


export function vectorEntrada(meta: MetaModelo, variables: Record<string, number | null | undefined>): Float32Array {
  return Float32Array.from(meta.variables, (v) => {
    const x = variables[v];
    return x === null || x === undefined || Number.isNaN(x) ? Number.NaN : x;
  });
}

async function crear(nombre: NombreModelo): Promise<Modelo> {
  const meta = await fuente.json(`modelo_${nombre}.json`);
  const ort = await cargarOrt();
  const sesion = await ort.InferenceSession.create(await fuente.binario(`modelo_${nombre}.onnx`));
  const entrada = meta.entrada_onnx || sesion.inputNames[0];
  // skl2onnx con zipmap=False: salidas `label` y `probabilities`.
  const salida = sesion.outputNames.includes('probabilities')
    ? 'probabilities'
    : sesion.outputNames[sesion.outputNames.length - 1];
  return {
    meta,
    async probabilidad(variables) {
      const x = vectorEntrada(meta, variables);
      const r = await sesion.run({ [entrada]: new ort.Tensor('float32', x, [1, x.length]) }, [salida]);
      const datos = r[salida].data as Float32Array;
      return datos.length >= 2 ? datos[1] : datos[0];
    },
  };
}

export function cargarModelo(nombre: NombreModelo): Promise<Modelo> {
  let m = cache.get(nombre);
  if (!m) {
    m = crear(nombre).catch((e) => {
      cache.delete(nombre); // permitir reintento cuando vuelva el internet
      throw new ModeloNoDisponible(nombre, e);
    });
    cache.set(nombre, m);
  }
  return m;
}
