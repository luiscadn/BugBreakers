/**
 * Esquema IndexedDB (Dexie v4) para el almacenamiento offline de Alerta Dengue.
 */

import Dexie, { type Table } from 'dexie';
import type { PaqueteCache, RegistroLocal } from './types';

export class AlertaDengueDB extends Dexie {
  paquetes!: Table<PaqueteCache, string>;
  evaluaciones!: Table<RegistroLocal, string>;
  tests!: Table<RegistroLocal, string>;
  reportes!: Table<RegistroLocal, string>;

  constructor() {
    super('alerta_dengue_offline');
    this.version(1).stores({
      paquetes: 'cod_divipola, version, actualizado_en',
      evaluaciones: 'id, creado_en, estado_sync, cod_divipola',
      tests: 'id, creado_en, estado_sync, cod_divipola',
      reportes: 'id, creado_en, estado_sync, cod_divipola',
    });
  }
}

export const db = new AlertaDengueDB();
