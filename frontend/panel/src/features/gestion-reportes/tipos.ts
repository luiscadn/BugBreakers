// Tipos y textos de los reportes, compartidos por la lista, el cajón de detalle y los filtros.
import type { NombreIcono } from '../../shared/ui/Icono'

export type Estado = 'recibido' | 'verificado' | 'atendido' | 'descartado'
export type Tipo = 'casos_en_zona' | 'criadero' | 'fumigacion_pendiente'
export type Reporte = {
  id: string
  tipo: Tipo
  cod_divipola: string
  municipio: string | null
  celda_geo: string | null
  descripcion: string | null
  creado_en: string
  estado: Estado
  motivo_estado: string | null
  actualizado_en: string | null
  simulado: boolean
}
export type Respuesta = { total: number; pagina: number; tamano: number; simulado: boolean; reportes: Reporte[] }

export const ESTADOS: Record<Estado, string> = { recibido: 'Recibido', verificado: 'Verificado', atendido: 'Atendido', descartado: 'Descartado' }
export const TONOS: Record<Estado, 'aviso' | 'info' | 'ok' | 'neutro'> = { recibido: 'aviso', verificado: 'info', atendido: 'ok', descartado: 'neutro' }
export const TIPOS: Record<Tipo, { texto: string; corto: string; icono: NombreIcono; tono: string }> = {
  fumigacion_pendiente: { texto: 'Fumigación pendiente', corto: 'Fumigación', icono: 'rociador', tono: 'coral' },
  casos_en_zona: { texto: 'Casos en la zona', corto: 'Síntomas', icono: 'termometro', tono: 'violeta' },
  criadero: { texto: 'Criadero o foco', corto: 'Criadero', icono: 'mosquito', tono: 'verde' },
}
// Mismas transiciones que valida la API (contrato 3.6).
export const SIGUIENTES: Record<Estado, { a: Estado; texto: string }[]> = {
  recibido: [{ a: 'verificado', texto: 'Verificar' }, { a: 'descartado', texto: 'Descartar' }],
  verificado: [{ a: 'atendido', texto: 'Marcar atendido' }, { a: 'descartado', texto: 'Descartar' }],
  atendido: [],
  descartado: [],
}
