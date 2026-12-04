import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Aviso } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { guardarRegistro } from '../../services'
import { useApp } from '../../state/AppState'
import type { TipoReporte } from '../../types'

const TIPOS: { valor: TipoReporte; etiqueta: string; detalle: string }[] = [
  { valor: 'casos_en_zona', etiqueta: 'Casos de dengue en mi zona', detalle: 'Sé de personas con dengue cerca' },
  { valor: 'criadero', etiqueta: 'Criadero o foco de mosquitos', detalle: 'Llantas, charcos, tanques destapados…' },
  { valor: 'fumigacion_pendiente', etiqueta: 'Fumigación pendiente', detalle: 'Se necesita fumigar o ya la pidieron' },
]
const MAX = 280

/** Detecta datos personales evidentes (teléfonos, correos) para no enviarlos por accidente. */
const pareceDatoPersonal = (t: string) => /@/.test(t) || /\d[\d\s.-]{6,}\d/.test(t)

export default function Reportar() {
  const { municipio, celda, pendientes } = useApp()
  const [tipo, setTipo] = useState<TipoReporte | null>(null)
  const [texto, setTexto] = useState('')
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)
  const [error, setError] = useState<string | null>(null)

  const personal = pareceDatoPersonal(texto)
  const listo = tipo !== null && !personal && texto.length <= MAX

  const enviar = async (consentimiento: boolean) => {
    if (!tipo || !municipio || !celda) return
    setError(null)
    try {
      await guardarRegistro(
        { tipo: 'reporte', tipo_reporte: tipo, descripcion: texto.trim() },
        { cod_divipola: municipio.cod, celda_geo: celda, consentimiento },
      )
      setGuardado({ consentimiento })
    } catch { setError('No pudimos guardar el reporte. Intenta de nuevo.') }
  }

  const otro = () => { setTipo(null); setTexto(''); setGuardado(null) }

  return (
    <RequiereMunicipio>
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold">Reportar en mi zona</h1>
        <p className="text-slate-700">Tu reporte es anónimo y ayuda a las entidades de salud a decidir dónde actuar primero.</p>

        {guardado ? (
          <div className="space-y-3">
            <Consentimiento etiquetaBoton="" guardado={guardado} pendientes={pendientes} onGuardar={async () => undefined} />
            <button type="button" className="btn btn-primario" onClick={otro}>Hacer otro reporte</button>
            <Link to="/mis-datos" className="btn btn-secundario">Ver mis datos</Link>
          </div>
        ) : (
          <>
            <fieldset className="space-y-3">
              <legend className="mb-2 text-lg font-bold">¿Qué quieres reportar?</legend>
              {TIPOS.map((t) => (
                <label key={t.valor}
                  className={`flex min-h-[56px] cursor-pointer items-start gap-3 rounded-xl border-2 p-3 ${tipo === t.valor ? 'border-marca-600 bg-marca-50' : 'border-slate-300 bg-white'}`}>
                  <input type="radio" name="tipo" className="mt-1 h-5 w-5 accent-marca-600" checked={tipo === t.valor} onChange={() => setTipo(t.valor)} />
                  <span><span className="block font-semibold">{t.etiqueta}</span><span className="block text-sm text-slate-600">{t.detalle}</span></span>
                </label>
              ))}
            </fieldset>

            <div>
              <label htmlFor="desc" className="text-lg font-bold">Cuéntanos un poco (opcional)</label>
              <textarea id="desc" value={texto} onChange={(e) => setTexto(e.target.value)} rows={4}
                aria-describedby="desc-ayuda" placeholder="Ej. Llantas con agua en el lote de la esquina"
                className="mt-1 w-full rounded-xl border-2 border-slate-300 p-3" />
              <p id="desc-ayuda" className={`mt-1 text-sm ${texto.length > MAX ? 'font-bold text-red-800' : 'text-slate-600'}`}>
                {texto.length}/{MAX} caracteres. No escribas nombres, teléfonos ni direcciones exactas.
              </p>
              {personal && <Aviso tipo="error">Parece que escribiste un teléfono o un correo. Quítalo para proteger tu privacidad.</Aviso>}
            </div>

            <p className="text-sm text-slate-600">Se guardará solo la zona aproximada (unos 1 km) y la fecha de hoy.</p>
            {error && <Aviso tipo="error">{error}</Aviso>}
            {listo ? (
              <Consentimiento etiquetaBoton="Enviar reporte" obligatorio guardado={null} pendientes={pendientes} onGuardar={enviar} />
            ) : (
              <p className="tarjeta text-slate-700" role="status">Elige qué quieres reportar para continuar.</p>
            )}
          </>
        )}
      </div>
    </RequiereMunicipio>
  )
}
