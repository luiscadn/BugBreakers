import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Aviso } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { Icono, type NombreIcono } from '../../components/Iconos'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { contador, pareceDatoPersonal } from '../../components/mensajes'
import { guardarRegistro, MAX_DESCRIPCION, registroDeReporte, type TipoReporte } from '../../services'
import { useApp } from '../../state/AppState'

const TIPOS: { valor: TipoReporte; etiqueta: string; detalle: string; icono: NombreIcono }[] = [
  { valor: 'casos_en_zona', etiqueta: 'Personas enfermas en mi zona', detalle: 'Conozco casos con fiebre o confirmados por un médico', icono: 'personas' },
  { valor: 'criadero', etiqueta: 'Criadero o foco de mosquitos', detalle: 'Llantas, charcos, tanques destapados…', icono: 'gota' },
  { valor: 'fumigacion_pendiente', etiqueta: 'Fumigación pendiente', detalle: 'Se necesita fumigar o ya la pidieron', icono: 'fumigar' },
]

export default function Reportar() {
  const { municipio, celda, pendientes } = useApp()
  const [tipo, setTipo] = useState<TipoReporte | null>(null)
  const [texto, setTexto] = useState('')
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)
  const [error, setError] = useState<string | null>(null)

  const personal = pareceDatoPersonal(texto)
  const c = contador(texto, MAX_DESCRIPCION)
  const listo = tipo !== null && !personal && !c.excede

  const enviar = async (consentimiento: boolean) => {
    if (!tipo || !municipio) return
    setError(null)
    try {
      const registro = registroDeReporte({ tipo_reporte: tipo, descripcion: texto }, { cod_divipola: municipio.cod, celda_geo: celda })
      await guardarRegistro(registro, consentimiento)
      setGuardado({ consentimiento })
    } catch { setError('No pudimos guardar el reporte en tu teléfono. Intenta de nuevo; si sigue igual, libera espacio y vuelve a probar.') }
  }

  const otro = () => { setTipo(null); setTexto(''); setGuardado(null) }

  return (
    <RequiereMunicipio>
      <div className="space-y-8">
        <header className="space-y-2">
          <h1>Reportar en mi zona</h1>
          <p className="text-petroleo-suave">Tu reporte es anónimo y ayuda a las entidades de salud a decidir dónde actuar primero.</p>
        </header>

        {guardado ? (
          <div className="space-y-4">
            <Consentimiento etiquetaBoton="" guardado={guardado} pendientes={pendientes} onGuardar={async () => undefined} />
            <button type="button" className="btn btn-primario" onClick={otro}>Hacer otro reporte</button>
            <Link to="/mis-datos" className="btn btn-secundario">Ver mis datos</Link>
          </div>
        ) : (
          <>
            <fieldset className="space-y-3">
              <legend className="mb-3 text-h3 font-display">¿Qué quieres reportar?</legend>
              {TIPOS.map((t) => (
                <label key={t.valor} className="opcion !items-start" data-seleccionada={tipo === t.valor}>
                  <input type="radio" name="tipo" checked={tipo === t.valor} onChange={() => setTipo(t.valor)} />
                  <Icono nombre={t.icono} className="mt-0.5 h-6 w-6 shrink-0 text-petroleo" />
                  <span className="min-w-0">
                    <span className="block text-label">{t.etiqueta}</span>
                    <span className="block text-aux text-petroleo-suave">{t.detalle}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="space-y-2">
              <label htmlFor="desc" className="block text-h3 font-display">Cuéntanos un poco (opcional)</label>
              <textarea id="desc" name="descripcion" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} maxLength={MAX_DESCRIPCION}
                aria-describedby="desc-ayuda desc-contador" aria-invalid={personal || c.excede}
                placeholder="Ej. Llantas con agua en el lote de la esquina…" className="campo" />
              <div className="flex items-start justify-between gap-4">
                <p id="desc-ayuda" className="text-aux text-petroleo-suave">No escribas nombres, teléfonos ni direcciones exactas.</p>
                <p id="desc-contador" className={`shrink-0 text-aux tabular-nums ${c.restantes <= 20 ? 'font-bold text-urgencia' : 'text-petroleo-suave'}`}>
                  {c.usados}/{MAX_DESCRIPCION}
                </p>
              </div>
              {personal && <Aviso tipo="error"><p>Parece que escribiste un teléfono o un correo. Quítalo para proteger tu privacidad.</p></Aviso>}
            </div>

            <p className="text-aux text-petroleo-suave">Se guardará solo la zona aproximada (unos 1 km) y la fecha de hoy.</p>
            {error && <Aviso tipo="error"><p>{error}</p></Aviso>}
            {listo ? (
              <Consentimiento etiquetaBoton="Guardar reporte" etiquetaConEnvio="Enviar reporte" obligatorio guardado={null} pendientes={pendientes} onGuardar={enviar} />
            ) : (
              <p className="contenedor-info" role="status">
                {personal ? 'Quita el dato personal para poder continuar.' : c.excede ? 'La descripción es muy larga. Acórtala para continuar.' : 'Elige qué quieres reportar para continuar.'}
              </p>
            )}
          </>
        )}
      </div>
    </RequiereMunicipio>
  )
}
