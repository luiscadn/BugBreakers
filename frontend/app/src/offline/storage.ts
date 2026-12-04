/**
 * Operaciones CRUD locales sobre IndexedDB (Dexie) según Contrato 6.
 */

import type { Table } from 'dexie';
import { db } from './db';
import { enviarAhora } from './sync';
import type {
  FiltroRegistros,
  RegistroLocal,
  RegistroNuevo,
  TipoRegistro,
} from './types';

const TABLAS_REGISTROS = [db.evaluaciones, db.tests, db.reportes] as const;

/** Devuelve la tabla Dexie correspondiente al tipo de registro. */
export function tablaParaTipo(tipo: TipoRegistro): Table<RegistroLocal, string> {
  switch (tipo) {
    case 'evaluacion_lugar':
      return db.evaluaciones;
    case 'test_sintomas':
      return db.tests;
    case 'reporte':
      return db.reportes;
    default: {
      const exhaustivo: never = tipo;
      throw new Error(`Tipo de registro no soportado: ${String(exhaustivo)}`);
    }
  }
}

function compararDescPorFecha(a: RegistroLocal, b: RegistroLocal): number {
  const tiempoA = Date.parse(a.creado_en);
  const tiempoB = Date.parse(b.creado_en);
  if (!Number.isNaN(tiempoA) && !Number.isNaN(tiempoB) && tiempoA !== tiempoB) {
    return tiempoB - tiempoA;
  }
  return b.creado_en.localeCompare(a.creado_en);
}

/**
 * Guarda un registro en IndexedDB con UUID v4 y marca temporal ISO 8601.
 * Si `consentimiento` es `false`, queda como `'local'` y nunca sale del teléfono.
 * Si `consentimiento` es `true`, queda como `'pendiente'` para sincronización.
 */
export async function guardarRegistro(
  registro: RegistroNuevo,
  consentimiento: boolean
): Promise<RegistroLocal> {
  const tabla = tablaParaTipo(registro.tipo);
  const registroLocal: RegistroLocal = {
    ...registro,
    id: crypto.randomUUID().toLowerCase(),
    creado_en: new Date().toISOString(),
    estado_sync: consentimiento ? 'pendiente' : 'local',
    error_sync: null,
  };

  await tabla.put(registroLocal);

  if (consentimiento && typeof navigator !== 'undefined' && navigator.onLine) {
    void enviarAhora().catch(() => {
      // El estado permanece 'pendiente' y el servicio de sync gestiona reintentos.
    });
  }

  return registroLocal;
}

/**
 * Cuenta el total de registros con `estado_sync === 'pendiente'`
 * en evaluaciones, tests y reportes.
 */
export async function pendientes(): Promise<number> {
  const conteos = await Promise.all(
    TABLAS_REGISTROS.map((tabla) =>
      tabla.where('estado_sync').equals('pendiente').count()
    )
  );
  return conteos.reduce((acum: number, n: number) => acum + n, 0);
}

/**
 * Lista los registros locales ordenados por `creado_en` descendente (más reciente primero).
 */
export async function listarRegistros(
  filtro?: FiltroRegistros
): Promise<RegistroLocal[]> {
  const tablas: Array<Table<RegistroLocal, string>> = filtro?.tipo
    ? [tablaParaTipo(filtro.tipo)]
    : [...TABLAS_REGISTROS];

  const grupos = await Promise.all(
    tablas.map((tabla) =>
      filtro?.estado
        ? tabla.where('estado_sync').equals(filtro.estado).toArray()
        : tabla.toArray()
    )
  );

  return grupos.flat().sort(compararDescPorFecha);
}

/**
 * Elimina todos los registros locales del usuario (evaluaciones, tests, reportes)
 * y la caché de paquetes/datos almacenados en IndexedDB.
 */
export async function borrarMisDatos(): Promise<void> {
  await db.transaction(
    'rw',
    [db.evaluaciones, db.tests, db.reportes, db.paquetes],
    async () => {
      await Promise.all([
        db.evaluaciones.clear(),
        db.tests.clear(),
        db.reportes.clear(),
        db.paquetes.clear(),
      ]);
    }
  );
}
