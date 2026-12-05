import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { cargarMunicipios, sinTildes, titulo } from '../../api/municipios'
import { Aviso } from '../../components/Avisos'
import { Icono, type NombreIcono } from '../../components/Iconos'
import { useApp } from '../../state/AppState'
import type { Municipio } from '../../types'

const ACCIONES: { a: string; t: string; d: string; i: NombreIcono }[] = [
  { a: '/lugar', t: 'Riesgo en mi zona', d: 'Responde unas preguntas sobre tu entorno', i: 'zona' },
  { a: '/sintomas', t: 'Tengo síntomas', d: 'Te decimos si conviene consultar o hacerte la prueba', i: 'sintomas' },
  { a: '/centros', t: 'Centros de salud', d: 'Los más cercanos, con teléfono', i: 'centros' },
  { a: '/reportar', t: 'Reportar en mi zona', d: 'Casos, criaderos o fumigación pendiente', i: 'reportar' },
  { a: '/mapa', t: 'Mapa del departamento', d: 'Requiere internet', i: 'mapa' },
  { a: '/mis-datos', t: 'Mis datos', d: 'Lo guardado en tu teléfono', i: 'datos' },
]

export default function Inicio() {
  const { municipio, elegirMunicipio, usarMiUbicacion, olvidarMunicipio } = useApp()
  const [lista, setLista] = useState<Municipio[]>([])
  const [q, setQ] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cambiando, setCambiando] = useState(false)

  useEffect(() => { cargarMunicipios().then(setLista).catch(() => setError('No pudimos cargar la lista de municipios.')) }, [])

  const resultados = useMemo(() => {
    const t = sinTildes(q)
    if (t.length < 2) return []
    // Primero el nombre exacto, luego los que empiezan igual, luego los que lo contienen, al final el departamento.
    const puntaje = (m: Municipio) => {
      const n = sinTildes(m.nombre)
      const palabras = n.split(/[\s,.-]+/)
      if (n === t) return 0
      if (palabras.includes(t)) return 0.5 // "cali" → "Santiago de Cali"
      if (n.startsWith(t)) return 1
      if (palabras.some((w) => w.startsWith(t))) return 1.5
      if (n.includes(t)) return 2
      return sinTildes(m.depto).includes(t) ? 3 : 9
    }
    return lista.map((m) => ({ m, p: puntaje(m) })).filter((x) => x.p < 9)
      .sort((a, b) => a.p - b.p || a.m.nombre.length - b.m.nombre.length).slice(0, 8).map((x) => x.m)
  }, [q, lista])

  const gps = async () => {
    setBuscando(true); setError(null)
    try { await usarMiUbicacion(); setCambiando(false) }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos usar tu ubicación.') }
    finally { setBuscando(false) }
  }

  const elegir = municipio && !cambiando
  return (
    <div className="space-y-5">
      <section className="space-y-1">
        <h1 className="text-3xl font-extrabold leading-tight text-marca-800">Cuídate del dengue</h1>
        <p className="text-slate-700">Mira el riesgo en tu zona, aprende qué hacer y sabe cuándo consultar. Funciona sin internet.</p>
      </section>

      {elegir ? (
        <section className="tarjeta flex items-center justify-between gap-3" aria-label="Tu municipio">
          <div className="min-w-0">
            <p className="text-sm text-slate-600">Tu municipio</p>
            <p className="truncate text-xl font-bold">{titulo(municipio.nombre)}</p>
            <p className="truncate text-sm text-slate-600">{titulo(municipio.depto)}</p>
          </div>
          <button type="button" className="min-h-tactil rounded-lg px-3 font-semibold text-marca-700 underline" onClick={() => setCambiando(true)}>Cambiar</button>
        </section>
      ) : (
        <section className="tarjeta space-y-3" aria-label="Elige tu municipio">
          <h2 className="text-xl font-bold">¿En qué municipio estás?</h2>
          <button type="button" className="btn btn-primario" onClick={gps} disabled={buscando}>
            {buscando ? 'Buscando…' : 'Usar mi ubicación'}
          </button>
          <p className="text-center text-sm text-slate-600">o búscalo por nombre</p>
          <label className="block">
            <span className="sr-only">Buscar municipio</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej. Cali, Tuluá, Bucaramanga"
              autoComplete="off" className="min-h-tactil w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg" />
          </label>
          {q.trim().length >= 2 && resultados.length === 0 && lista.length > 0 && (
            <p className="text-sm text-slate-600">No encontramos ese municipio. Revisa cómo lo escribiste.</p>
          )}
          <p className="sr-only" role="status">{resultados.length > 0 ? `${resultados.length} municipios encontrados` : ''}</p>
          {resultados.length > 0 && (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200">
              {resultados.map((m) => (
                <li key={m.cod}>
                  <button type="button" className="flex min-h-[52px] w-full flex-col items-start justify-center px-4 py-2 text-left hover:bg-marca-50"
                    onClick={() => { elegirMunicipio(m); setQ(''); setCambiando(false) }}>
                    <span className="font-semibold">{titulo(m.nombre)}</span>
                    <span className="text-sm text-slate-600">{titulo(m.depto)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && <Aviso tipo="error">{error}</Aviso>}
          {municipio && (
            <div className="flex gap-2">
              <button type="button" className="btn btn-suave" onClick={() => setCambiando(false)}>Cancelar</button>
              <button type="button" className="btn btn-suave" onClick={() => { olvidarMunicipio(); setCambiando(false) }}>Quitar</button>
            </div>
          )}
        </section>
      )}

      {!municipio && <p className="text-sm text-slate-700" role="status">Elige tu municipio para activar las opciones de abajo. “Mis datos” siempre está disponible.</p>}

      <nav aria-label="Qué quieres hacer" className="grid gap-3">
        {ACCIONES.map((a) => {
          const sinMuni = !municipio && a.a !== '/mis-datos'
          return (
            <Link key={a.a} to={a.a} aria-disabled={sinMuni}
              className={`tarjeta flex items-center gap-4 ${sinMuni ? 'pointer-events-none opacity-50' : 'hover:border-marca-600'}`}
              onClick={(e) => sinMuni && e.preventDefault()} tabIndex={sinMuni ? -1 : 0}>
              <span className="rounded-full bg-marca-100 p-3 text-marca-700"><Icono nombre={a.i} /></span>
              <span>
                <span className="block text-lg font-bold">{a.t}</span>
                <span className="block text-sm text-slate-600">{a.d}</span>
              </span>
            </Link>
          )
        })}
      </nav>

      <Aviso>No pedimos nombre, documento ni dirección. Alerta Dengue no diagnostica ni reemplaza la consulta médica. Si te sientes mal, ve a un centro de salud o llama al 123.</Aviso>
    </div>
  )
}
