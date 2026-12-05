// Exportar (P5): descarga las estadísticas agregadas en CSV. Datos: GET /v1/panel/exportar.csv (contrato 3.7).
import { useState } from 'react'
import { apiArchivo } from '../../shared/api'
import FiltroZona, { consultaDe, filtroListo, type Filtro } from '../../shared/FiltroZona'
import Pagina from '../../shared/ui/Pagina'
import Tarjeta from '../../shared/ui/Tarjeta'

export default function ExportarPage() {
  const [filtro, setFiltro] = useState<Filtro>({ cod: '', desde: '', hasta: '' })
  const [estado, setEstado] = useState<'listo' | 'descargando'>('listo')
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  async function descargar() {
    setEstado('descargando')
    setMensaje(null)
    try {
      const archivo = await apiArchivo(`/v1/panel/exportar.csv${consultaDe(filtro)}`)
      const nombre = `estadisticas_${filtro.cod || 'todos'}_${filtro.desde || 'inicio'}_${filtro.hasta || 'hoy'}.csv`
      const enlace = document.createElement('a')
      enlace.href = URL.createObjectURL(archivo)
      enlace.download = nombre
      enlace.click()
      URL.revokeObjectURL(enlace.href)
      setMensaje({ tipo: 'ok', texto: `Se descargó ${nombre}.` })
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo descargar' })
    } finally {
      setEstado('listo')
    }
  }

  return (
    <Pagina titulo="Exportar estadísticas" descripcion="Un archivo CSV con los conteos por municipio y semana epidemiológica, para tus informes.">
      <Tarjeta titulo="Qué quieres descargar" descripcion="Sin fechas, trae las últimas 8 semanas">
      <FiltroZona filtro={filtro} alCambiar={setFiltro} />
      <button type="button" className="btn btn-primario" onClick={descargar} disabled={estado === 'descargando' || !filtroListo(filtro)}>
        {estado === 'descargando' ? 'Preparando…' : 'Descargar CSV'}
      </button>
      {mensaje && <p role={mensaje.tipo === 'error' ? 'alert' : 'status'} className={mensaje.tipo === 'error' ? 'error' : 'pista'}>{mensaje.texto}</p>}

      </Tarjeta>

      <Tarjeta titulo="Qué trae el archivo">
      <ul className="lista-clara">
        <li>Una fila por municipio y semana: evaluaciones del lugar, cuestionarios de síntomas, cuántos recomendaron la prueba, signos de alarma y reportes por tipo.</li>
        <li>Solo conteos: no hay datos de personas ni ubicaciones.</li>
        <li>Los grupos de 1 a 4 registros van vacíos y la columna <code>pocos_datos</code> dice «si», para que nadie pueda ser identificado.</li>
        <li>Cada descarga queda registrada en la auditoría del panel.</li>
      </ul>
      </Tarjeta>
    </Pagina>
  )
}
