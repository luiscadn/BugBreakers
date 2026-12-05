/**
 * Simulación en memoria de Dexie (`AlertaDengueDB`) para pruebas unitarias en Vitest
 * sin requerir IndexedDB ni dependencias externas adicionales.
 */

import type { PaqueteCache, RegistroLocal } from '../types';

function clonar<T>(valor: T): T {
  return structuredClone(valor);
}

export class TablaMemoria<T extends object, K extends keyof T & string> {
  private readonly registros = new Map<T[K], T>();
  private readonly clavePrimaria: K;

  constructor(clavePrimaria: K) {
    this.clavePrimaria = clavePrimaria;
  }

  async put(item: T): Promise<T[K]> {
    const clave = item[this.clavePrimaria];
    this.registros.set(clave, clonar(item));
    return clave;
  }

  async get(clave: T[K]): Promise<T | undefined> {
    const encontrado = this.registros.get(clave);
    return encontrado ? clonar(encontrado) : undefined;
  }

  async update(clave: T[K], cambios: Partial<T>): Promise<number> {
    const actual = this.registros.get(clave);
    if (!actual) {
      return 0;
    }
    this.registros.set(clave, { ...actual, ...clonar(cambios) });
    return 1;
  }

  async clear(): Promise<void> {
    this.registros.clear();
  }

  async toArray(): Promise<T[]> {
    return Array.from(this.registros.values(), (item) => clonar(item));
  }

  where<C extends keyof T & string>(campo: C): {
    equals: (valor: T[C]) => {
      toArray: () => Promise<T[]>;
      count: () => Promise<number>;
    };
  } {
    return {
      equals: (valor: T[C]) => {
        const filtrar = (): T[] =>
          Array.from(this.registros.values())
            .filter((item) => item[campo] === valor)
            .map((item) => clonar(item));

        return {
          toArray: async () => filtrar(),
          count: async () => filtrar().length,
        };
      },
    };
  }
}

export class MockAlertaDengueDB {
  paquetes = new TablaMemoria<PaqueteCache, 'cod_divipola'>('cod_divipola');
  evaluaciones = new TablaMemoria<RegistroLocal, 'id'>('id');
  tests = new TablaMemoria<RegistroLocal, 'id'>('id');
  reportes = new TablaMemoria<RegistroLocal, 'id'>('id');

  async transaction<R>(
    _modo: string,
    _tablas: unknown[],
    trabajo: () => Promise<R>,
  ): Promise<R> {
    return trabajo();
  }

  async resetAll(): Promise<void> {
    await Promise.all([
      this.paquetes.clear(),
      this.evaluaciones.clear(),
      this.tests.clear(),
      this.reportes.clear(),
    ]);
  }
}

export const mockDb = new MockAlertaDengueDB();
