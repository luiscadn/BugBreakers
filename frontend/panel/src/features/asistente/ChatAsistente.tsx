// Panel lateral del asistente del panel (Repe, el repelente). Se carga al abrirlo: trae el modelo de intención (~600 kB).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Repelente from '../../shared/ui/Repelente'
import { api } from '../../shared/api'
import { useSesion } from '../../shared/sesion'
import { useNacional } from '../ranking-mapa/datosMapa'
import { municipiosPropios } from '../ranking-mapa/logica'
import { responderPanel, SUGERENCIAS, type Mensaje } from './logica'

type Turno = { de: 'persona'; texto: string } | { de: 'zancu'; m: Mensaje }

export default function ChatAsistente({ onCerrar }: { onCerrar: () => void }) {
  const [texto, setTexto] = useState('')
  const [turnos, setTurnos] = useState<Turno[]>([])
  const { sesion } = useSesion()
  const nacional = useNacional()
  const porRevisar = useQuery({
    queryKey: ['reportes', 'total', 'recibido'],
    queryFn: () => api<{ total: number }>('/v1/panel/reportes?tamano=1&estado=recibido'),
  })
  const datos = useMemo(() => ({
    municipios: nacional.data?.municipios ?? [],
    propios: municipiosPropios(sesion),
    modelo: nacional.data?.modelo && {
      version: nacional.data.modelo.version_modelo, anio: nacional.data.modelo.anio, semana: nacional.data.modelo.semana,
      conectado: nacional.data.modelo.conectado, metricas: nacional.data.modelo.metricas_test ?? {},
    },
    porRevisar: porRevisar.data?.total,
  }), [nacional.data, sesion, porRevisar.data])
  const fin = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }) }, [turnos])
  useEffect(() => {
    campo.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const preguntar = (p: string) => {
    const q = p.trim()
    if (!q) return
    setTurnos((t) => [...t, { de: 'persona', texto: q }, { de: 'zancu', m: responderPanel(q, datos) }])
    setTexto('')
  }
  const ultimo = [...turnos].reverse().find((t) => t.de === 'zancu')
  const sugerencias = ultimo?.de === 'zancu' ? ultimo.m.sugerencias : SUGERENCIAS

  return (
        <aside className="asis-panel" role="dialog" aria-label="Asistente Repe">
          <header>
            <Repelente tamano={40} estado="habla" />
            <div><b>Repe</b><small>Asistente del panel · no diagnostica</small></div>
            <button type="button" onClick={() => onCerrar()} aria-label="Cerrar el asistente">✕</button>
          </header>
          <div className="asis-chat" aria-live="polite">
            {turnos.length === 0 && (
              <p className="asis-burbuja zancu">Hola. Te ayudo a leer los datos del panel: dónde intervenir, cómo está un municipio, los reportes y el modelo. También sé de dengue.</p>
            )}
            {turnos.map((t, i) => t.de === 'persona'
              ? <p key={i} className="asis-burbuja persona">{t.texto}</p>
              : (
                <div key={i} className={`asis-burbuja zancu${t.m.urgente ? ' urgente' : ''}`}>
                  {t.m.textos.map((x, j) => <p key={j}>{x}</p>)}
                  {t.m.enlaces.length > 0 && (
                    <p className="asis-enlaces">
                      {t.m.enlaces.map((e) => e.a.startsWith('tel:')
                        ? <a key={e.a} href={e.a}>{e.texto}</a>
                        : <Link key={e.a} to={e.a} onClick={() => onCerrar()}>{e.texto}</Link>)}
                    </p>
                  )}
                  {t.m.fuente === 'zancu' && <small>Base de conocimiento de Zancu, el asistente de la app (OPS y MinSalud).</small>}
                </div>
              ))}
            <div ref={fin} />
          </div>
          <div className="asis-sugerencias">
            {sugerencias.slice(0, 4).map((s) => <button key={s} type="button" onClick={() => preguntar(s)}>{s}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); preguntar(texto) }}>
            <input ref={campo} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300}
              placeholder="Escribe tu pregunta…" aria-label="Pregunta para Repe" />
            <button type="submit" disabled={!texto.trim()}>Enviar</button>
          </form>
        </aside>
  )
}
