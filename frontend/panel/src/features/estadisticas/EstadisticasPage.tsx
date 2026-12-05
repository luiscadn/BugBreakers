// Estadísticas por zona (P2): conteos por semana epidemiológica. Datos: GET /v1/panel/estadisticas (contrato 3.4).
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../../shared/api'
import FiltroZona, { consultaDe, filtroListo, type Filtro } from '../../shared/FiltroZona'
import Simulado from '../../shared/ui/Simulado'
import Indicador from '../../shared/ui/Indicador'
import Pagina from '../../shared/ui/Pagina'
import Tabla from '../../shared/ui/Tabla'
import Tarjeta from '../../shared/ui/Tarjeta'

type Semana = {
  anio: number
  semana: number
  evaluaciones_lugar: number | null
  tests: number | null
  tests_recomendacion: number | null
  pct_recomendacion: number | null
  signos_alarma: number | null
  reportes: { casos_en_zona: number | null; criadero: number | null; fumigacion_pendiente: number | null }
  pocos_datos: boolean
}
type Respuesta = { cod: string | null; desde: string; hasta: string; simulado: boolean; semanas: Semana[] }

const numero = new Intl.NumberFormat('es-CO')
/** Un conteo oculto (grupo de 1 a 4) se escribe, no se deja en blanco. */
const conteo = (n: number | null) => (n === null ? <em className="oculto">Pocos datos</em> : numero.format(n))
const sumar = (valores: (number | null)[]) => valores.reduce<number>((s, v) => s + (v ?? 0), 0)

export default function EstadisticasPage() {
  const [filtro, setFiltro] = useState<Filtro>({ cod: '', desde: '', hasta: '' })
  const consulta = useQuery({
    queryKey: ['estadisticas', filtro],
    queryFn: () => api<Respuesta>(`/v1/panel/estadisticas${consultaDe(filtro)}`),
    enabled: filtroListo(filtro),
  })
  const semanas = consulta.data?.semanas ?? []
  const datos = semanas.map((s) => ({ ...s, etiqueta: `${s.anio}-S${String(s.semana).padStart(2, '0')}` }))
  const hayOcultos = semanas.some((s) => s.pocos_datos)

  return (
    <Pagina titulo="Estadísticas por zona" descripcion="Lo que la comunidad registró en la app, por semana epidemiológica. Solo conteos, nunca personas.">
      <FiltroZona filtro={filtro} alCambiar={setFiltro} />
      {consulta.isPending && filtroListo(filtro) && <p>Cargando…</p>}
      {consulta.error && <p role="alert" className="error">{consulta.error.message}</p>}

      {consulta.data && (
        <>
          <p className="pista">
            Del {consulta.data.desde} al {consulta.data.hasta}
            {consulta.data.cod ? ` · municipio ${consulta.data.cod}` : ' · todos tus municipios'}.{' '}
            {consulta.data.simulado && <Simulado />}
          </p>
          {semanas.length === 0 ? (
            <p>No hay cuestionarios ni reportes en ese periodo.</p>
          ) : (
            <>
              <div className="rejilla-indicadores">
                <Indicador simulado={consulta.data.simulado} icono="documento" tono="info" etiqueta="Cuestionarios de síntomas" valor={numero.format(sumar(semanas.map((s) => s.tests)))} />
                <Indicador simulado={consulta.data.simulado} icono="check" tono="ok" etiqueta="Con recomendación de prueba" valor={numero.format(sumar(semanas.map((s) => s.tests_recomendacion)))} />
                <Indicador simulado={consulta.data.simulado} icono="pulso" tono="alerta" etiqueta="Con signos de alarma" valor={numero.format(sumar(semanas.map((s) => s.signos_alarma)))} />
                <Indicador simulado={consulta.data.simulado} icono="personas" etiqueta="Reportes de la comunidad" valor={numero.format(sumar(semanas.flatMap((s) => Object.values(s.reportes))))} />
              </div>
              {hayOcultos && (
                <p className="pista">Los totales no incluyen los grupos de menos de 5 registros, que se ocultan por privacidad.</p>
              )}

              <Tarjeta titulo={<>Cuestionarios por semana {consulta.data.simulado && <Simulado />}</>} descripcion="Cuántos se hicieron, cuántos recomendaron la prueba y cuántos tuvieron signos de alarma">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={datos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="etiqueta" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="tests" name="Cuestionarios de síntomas" fill="#1F7A74" />
                    <Bar dataKey="tests_recomendacion" name="Con recomendación de prueba" fill="#0F3B3D" />
                    <Bar dataKey="signos_alarma" name="Con signos de alarma" fill="#D95335" />
                  </BarChart>
                </ResponsiveContainer>
              </Tarjeta>

              <Tarjeta titulo={<>Detalle por semana {consulta.data.simulado && <Simulado />}</>} descripcion="Datos agregados y anonimizados" relleno={false}>
                <Tabla>
                  <thead>
                    <tr>
                      <th>Semana</th>
                      <th>Evaluaciones del lugar</th>
                      <th>Cuestionarios</th>
                      <th>Recomiendan prueba</th>
                      <th>% con recomendación</th>
                      <th>Signos de alarma</th>
                      <th>Casos en la zona</th>
                      <th>Criaderos</th>
                      <th>Fumigación pendiente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {semanas.map((s) => (
                      <tr key={`${s.anio}-${s.semana}`}>
                        <th scope="row">{s.semana} de {s.anio}</th>
                        <td>{conteo(s.evaluaciones_lugar)}</td>
                        <td>{conteo(s.tests)}</td>
                        <td>{conteo(s.tests_recomendacion)}</td>
                        <td>{s.pct_recomendacion === null ? '–' : `${s.pct_recomendacion.toLocaleString('es-CO')} %`}</td>
                        <td>{conteo(s.signos_alarma)}</td>
                        <td>{conteo(s.reportes.casos_en_zona)}</td>
                        <td>{conteo(s.reportes.criadero)}</td>
                        <td>{conteo(s.reportes.fumigacion_pendiente)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Tabla>
              </Tarjeta>
            </>
          )}
        </>
      )}
    </Pagina>
  )
}
