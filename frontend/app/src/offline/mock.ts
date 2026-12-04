/**
 * FUNCIONES SIMULADAS de Luis (offline, sync, ubicación). Mismas firmas que las reales.
 * Guardan en localStorage solo para poder probar el recorrido; Luis las reemplaza por Dexie.
 */
import { cargarMunicipios, celdaGeo, haversineKm } from '../api/municipios'
import { getJson, hayApi } from '../api/cliente'
import type {
  EstadoSync, NuevoRegistro, PaqueteMunicipio, Registro, ResultadoEnvio, Ubicacion,
} from '../types'

const CLAVE = 'mock:registros'
const leer = (): Registro[] => {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as Registro[] } catch { return [] }
}
const escribir = (r: Registro[]) => {
  localStorage.setItem(CLAVE, JSON.stringify(r))
  window.dispatchEvent(new Event('registros-cambiaron'))
}

function fechaColombia(d = new Date()): string {
  const col = new Date(d.getTime() - 5 * 3600_000)
  return col.toISOString().replace('Z', '').replace(/\.\d+$/, '') + '-05:00'
}

export async function guardarRegistro(
  nuevo: NuevoRegistro,
  ctx: { cod_divipola: string; celda_geo: string; consentimiento: boolean },
): Promise<Registro> {
  const estado: EstadoSync = ctx.consentimiento ? 'pendiente' : 'local'
  const registro = {
    ...nuevo, id: crypto.randomUUID(), creado_en: fechaColombia(),
    cod_divipola: ctx.cod_divipola, celda_geo: ctx.celda_geo, estado_sync: estado,
  } as Registro
  escribir([registro, ...leer()])
  return registro
}

export async function listarRegistros(): Promise<Registro[]> { return leer() }
export async function pendientes(): Promise<number> {
  return leer().filter((r) => r.estado_sync === 'pendiente').length
}

export async function enviarAhora(): Promise<ResultadoEnvio> {
  const todos = leer()
  const cola = todos.filter((r) => r.estado_sync === 'pendiente')
  if (!navigator.onLine) return { enviados: 0, pendientes: cola.length, error: 'Sin conexión. Se enviará cuando vuelva la señal.' }
  await new Promise((r) => setTimeout(r, 600))
  const ids = new Set(cola.map((r) => r.id))
  escribir(todos.map((r) => (ids.has(r.id) ? { ...r, estado_sync: 'enviado' as const } : r)))
  return { enviados: cola.length, pendientes: 0 }
}

export async function borrarMisDatos(): Promise<void> {
  localStorage.removeItem(CLAVE)
  localStorage.removeItem('alerta-dengue:municipio')
  window.dispatchEvent(new Event('registros-cambiaron'))
}

export async function ubicacionActual(): Promise<Ubicacion> {
  const pos = await new Promise<GeolocationPosition>((ok, no) => {
    if (!navigator.geolocation) return no(new Error('Este dispositivo no permite usar la ubicación.'))
    navigator.geolocation.getCurrentPosition(ok, () => no(new Error('No pudimos obtener tu ubicación. Elige tu municipio en la lista.')), { timeout: 10000 })
  })
  const { latitude: lat, longitude: lon } = pos.coords
  const lista = await cargarMunicipios()
  const cerca = lista.reduce((a, m) => (haversineKm(lat, lon, m.lat, m.lon) < haversineKm(lat, lon, a.lat, a.lon) ? m : a))
  return { lat, lon, cod_divipola: cerca.cod, celda_geo: celdaGeo(lat, lon) }
}

export async function paqueteMunicipio(cod: string): Promise<PaqueteMunicipio> {
  if (hayApi) {
    try { return await getJson<PaqueteMunicipio>(`/v1/municipios/${cod}/paquete`) } catch { /* cae al simulado */ }
  }
  const m = (await cargarMunicipios()).find((x) => x.cod === cod)
  if (!m) throw new Error('Municipio no encontrado')
  const ahora = new Date().toISOString()
  return {
    cod_divipola: m.cod, nombre: m.nombre, departamento: m.depto, version: 'simulado',
    generado_en: ahora, lat: m.lat, lon: m.lon,
    prediccion_vigente: {
      anio: 2026, semana_epi: 49, horizonte: 't+2 a t+4', probabilidad: 0.41, nivel: 'medio',
      factores: [{ variable: 'lluvia_4s', texto: 'Lluvias por encima de lo normal en las últimas 4 semanas' }],
      version_modelo: 'falso', emitida_en: ahora,
    },
    centros: [
      { id: 'sim1', nombre: 'Hospital Ejemplo (dato simulado)', direccion: 'Calle 1 # 2-3', telefono: '6020000000', lat: m.lat + 0.012, lon: m.lon + 0.008, tipo: 'IPS pública', tiene_urgencias: true },
      { id: 'sim2', nombre: 'Centro de Salud Ejemplo (dato simulado)', direccion: 'Carrera 4 # 5-6', telefono: null, lat: m.lat - 0.006, lon: m.lon + 0.015, tipo: 'IPS pública', tiene_urgencias: false },
      { id: 'sim3', nombre: 'Clínica Ejemplo (dato simulado)', direccion: 'Avenida 7 # 8-9', telefono: '6021111111', lat: m.lat + 0.03, lon: m.lon - 0.02, tipo: 'IPS privada', tiene_urgencias: true },
    ],
  }
}
