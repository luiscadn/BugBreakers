/**
 * API pública del módulo offline (Contrato 6 de `docs/contratos.md`).
 */

export type * from './types';

export { construirUrlApi, resolverApiBase } from './apiBase';
export { AlertaDengueDB, db } from './db';
export {
  buscarMunicipioMasCercano,
  cargarMunicipiosCoords,
  centrosOrdenados,
  haversineKm,
  redondearCeldaGeo,
  ubicacionActual,
} from './geo';
export type { CentroBase, Coordenadas, MunicipioCoord } from './geo';
export {
  esPaqueteDesactualizado,
  paqueteMunicipio,
  verificarManifiestoModelos,
} from './paquetes';
export {
  borrarMisDatos,
  guardarRegistro,
  listarRegistros,
  pendientes,
  tablaParaTipo,
} from './storage';
export {
  construirPayloadRegistro,
  enviarAhora,
  iniciarAutoSync,
} from './sync';
