// Cajón lateral con el detalle de un reporte y el cambio de estado, que exige motivo (contrato 3.6).
import { useEffect, useState, type FormEvent } from 'react'
import { titulo } from '../../shared/municipios'
import Etiqueta from '../../shared/ui/Etiqueta'
import Icono from '../../shared/ui/Icono'
import Simulado from '../../shared/ui/Simulado'
import { ESTADOS, SIGUIENTES, TIPOS, TONOS, type Estado, type Reporte } from './tipos'

const fecha = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short' })

export default function CajonReporte({ reporte, zona, destino, guardando, error, alGuardar, alCerrar }: {
  reporte: Reporte
  /** Nombre de la comuna, si se pudo ubicar. */
  zona: string | null
  /** Estado al que se quiere pasar cuando se abrió desde una acción rápida de la lista. */
  destino: Estado | null
  guardando: boolean
  error: string | null
  alGuardar: (a: Estado, motivo: string) => void
  alCerrar: () => void
}) {
  const [a, setA] = useState<Estado | null>(destino)
  const [motivo, setMotivo] = useState('')
  const tipo = TIPOS[reporte.tipo]
  const siguientes = SIGUIENTES[reporte.estado]

  // Al cambiar de reporte o de acción, el formulario empieza limpio.
  useEffect(() => {
    setA(destino)
    setMotivo('')
  }, [reporte.id, destino])

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && alCerrar()
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [alCerrar])

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (a) alGuardar(a, motivo.trim())
  }

  return (
    <div className="cajon-fondo" onMouseDown={alCerrar}>
      <aside className="cajon" role="dialog" aria-modal="true" aria-label="Detalle del reporte" onMouseDown={(e) => e.stopPropagation()}>
        <header className="cajon-cabecera">
          <div>
            <span>Detalle del reporte</span>
            <strong>{reporte.id.slice(0, 13)}</strong>
          </div>
          <button type="button" className="barra-icono" onClick={alCerrar} aria-label="Cerrar el detalle"><Icono nombre="cerrar" /></button>
        </header>

        <div className="cajon-titulo">
          <span className={`tipo-icono grande tono-${tipo.tono}`}><Icono nombre={tipo.icono} /></span>
          <div>
            {reporte.simulado && <Simulado />}
            <h2>{tipo.texto}</h2>
            <Etiqueta tono={TONOS[reporte.estado]}>{ESTADOS[reporte.estado]}</Etiqueta>
          </div>
        </div>

        <dl className="cajon-datos">
          <div><dt>Municipio</dt><dd>{reporte.municipio ? titulo(reporte.municipio) : reporte.cod_divipola}</dd></div>
          <div><dt>Zona</dt><dd>{zona ?? 'Zona aproximada de 1 km'}{reporte.celda_geo && <small> · celda {reporte.celda_geo}</small>}</dd></div>
          <div><dt>Recibido</dt><dd>{fecha.format(new Date(reporte.creado_en))}</dd></div>
          <div><dt>Descripción</dt><dd>{reporte.descripcion ?? 'Sin descripción'}</dd></div>
          {reporte.motivo_estado && <div><dt>Último cambio</dt><dd>{reporte.motivo_estado}</dd></div>}
          <div><dt>Privacidad</dt><dd>Sin datos personales ni ubicación exacta</dd></div>
        </dl>

        <p className="cajon-nota"><Icono nombre="alerta" /> Este reporte de la comunidad no es un caso confirmado de dengue.</p>

        {siguientes.length === 0 ? (
          <p className="pista">Este reporte ya está cerrado: no admite más cambios.</p>
        ) : (
          <form className="cajon-accion" onSubmit={enviar}>
            <fieldset>
              <legend>Cambiar el estado</legend>
              {siguientes.map((s) => (
                <label key={s.a} className={a === s.a ? 'elegido' : ''}>
                  <input type="radio" name="estado" checked={a === s.a} onChange={() => setA(s.a)} />
                  {s.texto}
                </label>
              ))}
            </fieldset>
            <label className="cajon-motivo">
              Motivo (obligatorio, queda en la auditoría)
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} minLength={5} maxLength={280} rows={3} required />
              <small>{motivo.trim().length < 5 ? 'Mínimo 5 caracteres' : `${motivo.trim().length} de 280`}</small>
            </label>
            {error && <p role="alert" className="error">{error}</p>}
            <div className="cajon-botones">
              <button type="button" className="btn btn-secundario" onClick={alCerrar}>Cancelar</button>
              <button type="submit" className="btn btn-primario" disabled={!a || guardando || motivo.trim().length < 5}>
                {guardando ? 'Guardando…' : a ? `Pasar a «${ESTADOS[a]}»` : 'Elige un estado'}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  )
}
