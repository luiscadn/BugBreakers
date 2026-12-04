/**
 * Caché offline de paquetes municipales y verificación del manifiesto de modelos.
 *
 * Cumple con:
 * - Contrato 2: esquema `PaqueteMunicipio`.
 * - Contrato 3: `GET /v1/municipios/{cod}/paquete` y `GET /v1/modelos/manifiesto`.
 * - Contrato 6: firma de `paqueteMunicipio(cod_divipola)`.
 */

import { construirUrlApi } from './apiBase';
import { db } from './db';
import type {
  ManifiestoModelos,
  PaqueteCache,
  PaqueteMunicipio,
  PaqueteResultado,
  ResultadoManifiesto,
} from './types';

const HORAS_24_MS = 24 * 60 * 60 * 1000;
const DIAS_14_MS = 14 * 24 * 60 * 60 * 1000;
const TIMEOUT_RED_MS = 10_000;
const CLAVE_MANIFIESTO_STORAGE = 'alerta_dengue_manifiesto_modelos_v1';

interface ManifiestoGuardado {
  actualizado_en: string;
  manifiesto: ManifiestoModelos;
}

const paquetesEnVuelo = new Map<string, Promise<PaqueteResultado>>();
let manifiestoEnVuelo: Promise<ResultadoManifiesto> | null = null;
let manifiestoMemoria: ManifiestoGuardado | null = null;

function hayConexion(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

function esVigente24h(isoFecha: string | null | undefined, ahoraMs = Date.now()): boolean {
  if (!isoFecha) {
    return false;
  }
  const fechaMs = Date.parse(isoFecha);
  if (Number.isNaN(fechaMs)) {
    return false;
  }
  return ahoraMs - fechaMs <= HORAS_24_MS;
}

/**
 * Indica si un paquete municipal tiene más de 14 días desde su `generado_en`.
 */
export function esPaqueteDesactualizado(
  paquete: Pick<PaqueteMunicipio, 'generado_en'>,
  ahoraMs = Date.now(),
): boolean {
  const generadoMs = Date.parse(paquete.generado_en);
  if (Number.isNaN(generadoMs)) {
    return true;
  }
  return ahoraMs - generadoMs > DIAS_14_MS;
}

async function fetchJsonConTimeout(url: string, timeoutMs = TIMEOUT_RED_MS): Promise<unknown> {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), timeoutMs);

  try {
    const respuesta = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controlador.signal,
    });
    if (!respuesta.ok) {
      throw new Error(`HTTP ${respuesta.status}`);
    }
    return (await respuesta.json()) as unknown;
  } finally {
    clearTimeout(temporizador);
  }
}

function esPaqueteValido(valor: unknown): valor is PaqueteMunicipio {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) {
    return false;
  }
  const candidato = valor as Partial<PaqueteMunicipio>;
  return (
    typeof candidato.cod_divipola === 'string' &&
    typeof candidato.version === 'string' &&
    typeof candidato.generado_en === 'string'
  );
}

async function leerPaqueteCache(codDivipola: string): Promise<PaqueteCache | undefined> {
  try {
    return await db.paquetes.get(codDivipola);
  } catch {
    return undefined;
  }
}

async function guardarPaqueteCache(entrada: PaqueteCache): Promise<void> {
  try {
    await db.paquetes.put(entrada);
  } catch {
    // Si IndexedDB falla (p. ej. modo privado restringido), la respuesta de red sigue siendo utilizable.
  }
}

function resultadoDesdeCache(enCache: PaqueteCache): PaqueteResultado {
  return {
    paquete: enCache.json,
    origen: 'cache',
    desactualizado: esPaqueteDesactualizado(enCache.json),
  };
}

async function resolverPaqueteMunicipio(codDivipola: string): Promise<PaqueteResultado> {
  const enCache = await leerPaqueteCache(codDivipola);
  const tieneCacheValido = Boolean(enCache && esPaqueteValido(enCache.json));

  if (tieneCacheValido && enCache && esVigente24h(enCache.actualizado_en)) {
    return resultadoDesdeCache(enCache);
  }

  if (!hayConexion()) {
    return tieneCacheValido && enCache
      ? resultadoDesdeCache(enCache)
      : { paquete: null, origen: 'sin_datos', desactualizado: false };
  }

  try {
    const datos = await fetchJsonConTimeout(
      construirUrlApi(`/v1/municipios/${codDivipola}/paquete`),
    );
    if (!esPaqueteValido(datos)) {
      throw new Error('Paquete municipal con formato inválido');
    }

    const entrada: PaqueteCache = {
      cod_divipola: datos.cod_divipola,
      version: datos.version,
      actualizado_en: new Date().toISOString(),
      json: datos,
    };
    await guardarPaqueteCache(entrada);

    return {
      paquete: datos,
      origen: 'red',
      desactualizado: esPaqueteDesactualizado(datos),
    };
  } catch {
    if (tieneCacheValido && enCache) {
      return resultadoDesdeCache(enCache);
    }
    return { paquete: null, origen: 'sin_datos', desactualizado: false };
  }
}

/**
 * Obtiene el paquete offline del municipio:
 * - Usa caché de IndexedDB si `actualizado_en` tiene <= 24 horas (`origen: 'cache'`).
 * - Si no existe o expiró y hay conexión, descarga de `GET /v1/municipios/{cod}/paquete` (`origen: 'red'`).
 * - Ante fallo de red, cae al caché previo si existe; si no, retorna `origen: 'sin_datos'`.
 * - Marca `desactualizado: true` si `paquete.generado_en` supera 14 días.
 */
export async function paqueteMunicipio(cod_divipola: string): Promise<PaqueteResultado> {
  if (!/^\d{5}$/.test(cod_divipola)) {
    return { paquete: null, origen: 'sin_datos', desactualizado: false };
  }

  const existente = paquetesEnVuelo.get(cod_divipola);
  if (existente) {
    return existente;
  }

  const promesa = resolverPaqueteMunicipio(cod_divipola).finally(() => {
    paquetesEnVuelo.delete(cod_divipola);
  });
  paquetesEnVuelo.set(cod_divipola, promesa);
  return promesa;
}

function leerManifiestoCache(): ManifiestoGuardado | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const crudo = localStorage.getItem(CLAVE_MANIFIESTO_STORAGE);
      if (crudo) {
        const parsed = JSON.parse(crudo) as Partial<ManifiestoGuardado>;
        if (
          parsed &&
          typeof parsed.actualizado_en === 'string' &&
          parsed.manifiesto &&
          typeof parsed.manifiesto === 'object'
        ) {
          manifiestoMemoria = parsed as ManifiestoGuardado;
          return manifiestoMemoria;
        }
      }
    }
  } catch {
    // Fallback a memoria si localStorage no está disponible.
  }
  return manifiestoMemoria;
}

function guardarManifiestoCache(entrada: ManifiestoGuardado): void {
  manifiestoMemoria = entrada;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLAVE_MANIFIESTO_STORAGE, JSON.stringify(entrada));
    }
  } catch {
    // Ignorar errores de cuota o acceso restringido.
  }
}

function versionDe(manifiesto: ManifiestoModelos | undefined, clave: 'riesgo' | 'sintomas' | 'reglas'): string | null {
  const bloque = manifiesto?.[clave];
  if (bloque && typeof bloque === 'object' && 'version' in bloque && typeof bloque.version === 'string') {
    return bloque.version;
  }
  return null;
}

function cambioAlgunaVersion(anterior: ManifiestoModelos | undefined, nuevo: ManifiestoModelos): boolean {
  if (!anterior) {
    return true;
  }
  return (
    versionDe(anterior, 'riesgo') !== versionDe(nuevo, 'riesgo') ||
    versionDe(anterior, 'sintomas') !== versionDe(nuevo, 'sintomas') ||
    versionDe(anterior, 'reglas') !== versionDe(nuevo, 'reglas')
  );
}

async function resolverManifiestoModelos(forzar: boolean): Promise<ResultadoManifiesto> {
  const enCache = leerManifiestoCache();

  if (!forzar && enCache && esVigente24h(enCache.actualizado_en)) {
    return {
      manifiesto: enCache.manifiesto,
      origen: 'cache',
      actualizado_en: enCache.actualizado_en,
      cambio_version: false,
    };
  }

  if (!hayConexion()) {
    return enCache
      ? {
          manifiesto: enCache.manifiesto,
          origen: 'cache',
          actualizado_en: enCache.actualizado_en,
          cambio_version: false,
        }
      : {
          manifiesto: null,
          origen: 'sin_datos',
          actualizado_en: null,
          cambio_version: false,
        };
  }

  try {
    const datos = await fetchJsonConTimeout(construirUrlApi('/v1/modelos/manifiesto'));
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
      throw new Error('Manifiesto de modelos inválido');
    }

    const manifiesto = datos as ManifiestoModelos;
    const actualizadoEn = new Date().toISOString();
    const cambioVersion = cambioAlgunaVersion(enCache?.manifiesto, manifiesto);

    guardarManifiestoCache({
      actualizado_en: actualizadoEn,
      manifiesto,
    });

    return {
      manifiesto,
      origen: 'red',
      actualizado_en: actualizadoEn,
      cambio_version: cambioVersion,
    };
  } catch {
    if (enCache) {
      return {
        manifiesto: enCache.manifiesto,
        origen: 'cache',
        actualizado_en: enCache.actualizado_en,
        cambio_version: false,
      };
    }
    return {
      manifiesto: null,
      origen: 'sin_datos',
      actualizado_en: null,
      cambio_version: false,
    };
  }
}

/**
 * Consulta `GET /v1/modelos/manifiesto` cuando hay red y han pasado más de 24 horas
 * desde la última verificación (o si `forzar` es `true`).
 */
export async function verificarManifiestoModelos(forzar = false): Promise<ResultadoManifiesto> {
  if (manifiestoEnVuelo) {
    return manifiestoEnVuelo;
  }

  manifiestoEnVuelo = resolverManifiestoModelos(forzar).finally(() => {
    manifiestoEnVuelo = null;
  });
  return manifiestoEnVuelo;
}
