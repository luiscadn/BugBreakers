/**
 * ÚNICO punto por el que las pantallas llaman a la lógica y al offline.
 * Hoy apunta a los simulados. Cuando Isabella (src/logic/index.ts) y Luis (src/offline/index.ts)
 * suban lo real, solo se cambian estas dos líneas; las pantallas no se tocan.
 */
export { evaluarLugar, evaluarSintomas, seleccionarPrecauciones } from './logic/mock'
export {
  guardarRegistro, listarRegistros, pendientes, enviarAhora, borrarMisDatos,
  ubicacionActual, paqueteMunicipio,
} from './offline/mock'
