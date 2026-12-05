import { useState } from 'react'
import { Link } from 'react-router-dom'
import { titulo } from '../../api/municipios'
import { Aviso } from '../../components/Avisos'
import Consentimiento from '../../components/Consentimiento'
import { Icono, type NombreIcono } from '../../components/Iconos'
import Ondas from '../../components/Ondas'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { contador, pareceDatoPersonal } from '../../components/mensajes'
import { guardarRegistro, MAX_DESCRIPCION, registroDeReporte, type TipoReporte } from '../../services'
import { useApp } from '../../state/AppState'
import { clasificarReporte } from '../../components/clasificarReporte'

interface Tipo { valor: TipoReporte; etiqueta: string; detalle: string; icono: NombreIcono; color: string; frases: string[] }

const TIPOS: Tipo[] = [
  {
    valor: 'criadero', etiqueta: 'Criadero de mosquitos', detalle: 'Agua quieta donde se cría el Aedes', icono: 'gota',
    color: 'bg-agua text-turquesa-texto',
    frases: ['Llantas con agua', 'Tanque destapado', 'Lote con basura', 'Charco que no se seca', 'Canaleta tapada'],
  },
  {
    valor: 'casos_en_zona', etiqueta: 'Personas enfermas', detalle: 'Varios con fiebre o casos confirmados', icono: 'personas',
    color: 'bg-urgencia-fondo text-urgencia',
    frases: ['Varias personas con fiebre', 'Un caso confirmado por médico', 'Niños con fiebre en el colegio'],
  },
  {
    valor: 'fumigacion_pendiente', etiqueta: 'Fumigación pendiente', detalle: 'Hace falta fumigar o la pidieron', icono: 'fumigar',
    color: 'bg-[#FBE3CF] text-[#7A3E12]',
    frases: ['Nunca han fumigado aquí', 'La pidieron y no ha llegado', 'Hay muchos mosquitos de día'],
  },
]

const DESPUES: { i: NombreIcono; t: string }[] = [
  { i: 'enviar', t: 'Llega al panel de la secretaría de salud, sin tu identidad.' },
  { i: 'mapa', t: 'Se agrupa con otros reportes de tu zona de 1 km.' },
  { i: 'fumigar', t: 'Les ayuda a decidir dónde revisar o fumigar primero.' },
]

export default function Reportar() {
  const { municipio, celda, pendientes } = useApp()
  const [tipo, setTipo] = useState<TipoReporte | null>(null)
  const [libre, setLibre] = useState(false)
  const [tipoManual, setTipoManual] = useState<TipoReporte | null>(null)
  const [texto, setTexto] = useState('')
  const [guardado, setGuardado] = useState<null | { consentimiento: boolean }>(null)
  const [error, setError] = useState<string | null>(null)

  const elegido = TIPOS.find((t) => t.valor === tipo) ?? null
  const sugerido = libre ? clasificarReporte(texto) : null
  const tipoFinal: TipoReporte | null = libre ? (tipoManual ?? sugerido) : tipo
  const personal = pareceDatoPersonal(texto)
  const c = contador(texto, MAX_DESCRIPCION)
  const faltaTexto = libre && texto.trim().length < 10
  const listo = tipoFinal !== null && !personal && !c.excede && !faltaTexto

  /** Una frase rápida se suma a la descripción (o se quita si ya estaba). */
  const alternarFrase = (f: string) => {
    const partes = texto.split('. ').map((p) => p.trim().replace(/\.$/, '')).filter(Boolean)
    const nuevas = partes.includes(f) ? partes.filter((p) => p !== f) : [...partes, f]
    const t = nuevas.join('. ')
    if (t.length <= MAX_DESCRIPCION) setTexto(t)
  }
  const fraseActiva = (f: string) => texto.split('. ').map((p) => p.trim().replace(/\.$/, '')).includes(f)

  const enviar = async (consentimiento: boolean) => {
    if (!tipoFinal || !municipio) return
    setError(null)
    try {
      const registro = registroDeReporte({ tipo_reporte: tipoFinal, descripcion: texto }, { cod_divipola: municipio.cod, celda_geo: celda })
      await guardarRegistro(registro, consentimiento)
      setGuardado({ consentimiento })
    } catch { setError('No pudimos guardar el reporte en tu teléfono. Intenta de nuevo; si sigue igual, libera espacio y vuelve a probar.') }
  }

  const otro = () => { setTipo(null); setLibre(false); setTipoManual(null); setTexto(''); setGuardado(null) }
  const lugar = municipio ? titulo(municipio.nombre) : 'tu municipio'

  if (guardado) {
    return (
      <RequiereMunicipio>
        <div className="space-y-6">
          <section className="bloque-marca sube-suave px-6 pb-7 pt-8 text-center">
            <Ondas className="absolute left-1/2 top-0 h-96 w-96 -translate-x-1/2 -translate-y-1/3" />
            <div className="relative flex flex-col items-center">
              <span aria-hidden="true" className="logo-entra flex h-20 w-20 items-center justify-center rounded-full bg-brote text-petroleo shadow-[0_0_0_10px_rgba(189,231,141,0.15)]">
                <Icono nombre="check" className="h-10 w-10" />
              </span>
              <h1 className="mt-5">¡Gracias por reportar!</h1>
              <p className="mt-2 text-marfil/85">Cada reporte ayuda a cuidar a {lugar}.</p>
            </div>
          </section>
          <Consentimiento etiquetaBoton="" guardado={guardado} pendientes={pendientes} onGuardar={async () => undefined} />
          {guardado.consentimiento && (
            <section aria-labelledby="despues" className="tarjeta p-5">
              <h2 id="despues" className="text-h3">Qué pasa ahora</h2>
              <ol className="mt-4 space-y-4">
                {DESPUES.map((d) => (
                  <li key={d.t} className="flex items-start gap-4">
                    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-agua text-turquesa-texto"><Icono nombre={d.i} className="h-5 w-5" /></span>
                    <span className="pt-1.5">{d.t}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <button type="button" className="btn btn-primario" onClick={otro}>Hacer otro reporte</button>
          <Link to="/mis-datos" className="btn btn-secundario">Ver mis datos</Link>
        </div>
      </RequiereMunicipio>
    )
  }

  return (
    <RequiereMunicipio>
      <div className="space-y-6">
        <section className="bloque-marca sube-suave px-6 pb-7 pt-7">
          <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
          <div className="relative">
            <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brote text-petroleo"><Icono nombre="reportar" /></span>
            <h1 className="mt-4 text-display">Reporta en tu zona</h1>
            <p className="mt-3 text-marfil/85">Avisa de criaderos, enfermos o fumigaciones pendientes. Las entidades de salud lo ven en su mapa para decidir dónde actuar primero.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-pill bg-marfil/10 px-3 py-1 text-aux text-marfil/85"><Icono nombre="escudo" className="h-4 w-4" />Anónimo</span>
              <span className="inline-flex items-center gap-2 rounded-pill bg-marfil/10 px-3 py-1 text-aux text-marfil/85"><Icono nombre="nube" className="h-4 w-4" />Se envía cuando haya internet</span>
            </div>
          </div>
        </section>

        <fieldset>
          <legend className="mb-3 font-display text-h3">¿Qué quieres reportar?</legend>
          <div className="space-y-3">
            {TIPOS.map((t) => {
              const activo = !libre && tipo === t.valor
              return (
                <label key={t.valor}
                  className={`flex cursor-pointer items-center gap-4 rounded-[20px] border-2 p-4 transition-all duration-claro ease-claro active:scale-[0.99] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-turquesa ${activo ? 'border-turquesa bg-agua' : 'border-transparent bg-blanco shadow-tarjeta'}`}>
                  <input type="radio" name="tipo" className="sr-only" checked={activo} onChange={() => { setTipo(t.valor); setLibre(false); setTipoManual(null); setTexto('') }} />
                  <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${t.color}`}><Icono nombre={t.icono} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-label">{t.etiqueta}</span>
                    <span className="block text-aux text-petroleo-suave">{t.detalle}</span>
                  </span>
                  <span aria-hidden="true" className={`h-6 w-6 shrink-0 rounded-full border-2 ${activo ? 'border-turquesa bg-turquesa shadow-[inset_0_0_0_4px_#D3E8E4]' : 'border-petroleo/25'}`} />
                </label>
              )
            })}
            <label className={`flex cursor-pointer items-center gap-4 rounded-[20px] border-2 p-4 transition-all duration-claro ease-claro active:scale-[0.99] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-turquesa ${libre ? 'border-turquesa bg-agua' : 'border-dashed border-petroleo/25 bg-blanco'}`}>
              <input type="radio" name="tipo" className="sr-only" checked={libre} onChange={() => { setLibre(true); setTipo(null); setTipoManual(null); setTexto('') }} />
              <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-petroleo text-marfil"><Icono nombre="enviar" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-label">Escribir lo que vi</span>
                <span className="block text-aux text-petroleo-suave">Cuéntalo con tus palabras</span>
              </span>
              <span aria-hidden="true" className={`h-6 w-6 shrink-0 rounded-full border-2 ${libre ? 'border-turquesa bg-turquesa shadow-[inset_0_0_0_4px_#D3E8E4]' : 'border-petroleo/25'}`} />
            </label>
          </div>
        </fieldset>

        {libre && (
          <section aria-labelledby="libre-titulo" className="tarjeta sube-suave space-y-4 p-5">
            <div>
              <h2 id="libre-titulo" className="text-h3">Cuéntanos lo que viste</h2>
              <p className="text-aux text-petroleo-suave">Qué es y dónde, sin nombres ni direcciones exactas.</p>
            </div>
            <label htmlFor="desc-libre" className="sr-only">Lo que viste</label>
            <textarea id="desc-libre" name="descripcion" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} maxLength={MAX_DESCRIPCION}
              aria-invalid={personal || c.excede} placeholder="Ej. En el parque hay un tanque destapado lleno de agua…" className="campo rounded-[14px]" />
            <div className="flex items-start justify-between gap-4">
              <p className="text-aux text-petroleo-suave">{faltaTexto ? 'Escribe un poco más para poder enviarlo.' : 'Se envía tal cual a la secretaría de salud.'}</p>
              <p className={`shrink-0 text-aux tabular-nums ${c.restantes <= 20 ? 'font-bold text-urgencia' : 'text-petroleo-suave'}`}>{c.usados}/{MAX_DESCRIPCION}</p>
            </div>
            {personal && <Aviso tipo="error"><p>Parece que escribiste un teléfono o un correo. Quítalo para proteger tu privacidad.</p></Aviso>}
            {!faltaTexto && (
              <div className="border-t border-petroleo/10 pt-4">
                <p className="mb-2 text-label">{tipoFinal ? 'Lo enviaremos como:' : '¿Qué es lo que viste?'}</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo de reporte">
                  {TIPOS.map((t) => {
                    const sel = tipoFinal === t.valor
                    return (
                      <button key={t.valor} type="button" role="radio" aria-checked={sel} onClick={() => setTipoManual(t.valor)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-pill border-2 px-3 text-aux font-bold transition-colors duration-claro ease-claro ${sel ? 'border-turquesa bg-turquesa text-blanco' : 'border-petroleo/[.14] bg-marfil text-petroleo'}`}>
                        <Icono nombre={t.icono} className="h-4 w-4" />{t.etiqueta}
                      </button>
                    )
                  })}
                </div>
                {tipoFinal && !tipoManual && sugerido && <p className="mt-2 text-aux text-petroleo-suave">Lo sugerimos por lo que escribiste. Tócalo para cambiarlo.</p>}
              </div>
            )}
          </section>
        )}

        {elegido && (
          <section aria-labelledby="desc-titulo" className="tarjeta sube-suave space-y-4 p-5">
            <div>
              <h2 id="desc-titulo" className="text-h3">Cuéntanos un poco</h2>
              <p className="text-aux text-petroleo-suave">Toca lo que aplica o escribe. Es opcional.</p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Frases rápidas">
              {elegido.frases.map((f) => {
                const activa = fraseActiva(f)
                return (
                  <button key={f} type="button" aria-pressed={activa} onClick={() => alternarFrase(f)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-pill border-2 px-3 text-aux font-bold transition-colors duration-claro ease-claro ${activa ? 'border-turquesa bg-turquesa text-blanco' : 'border-petroleo/[.14] bg-marfil text-petroleo hover:border-turquesa'}`}>
                    <Icono nombre={activa ? 'check' : 'mas'} className="h-4 w-4" />{f}
                  </button>
                )
              })}
            </div>
            <div className="space-y-2">
              <label htmlFor="desc" className="sr-only">Descripción</label>
              <textarea id="desc" name="descripcion" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={MAX_DESCRIPCION}
                aria-describedby="desc-ayuda desc-contador" aria-invalid={personal || c.excede}
                placeholder="Ej. Llantas con agua en el lote de la esquina…" className="campo rounded-[14px]" />
              <div className="flex items-start justify-between gap-4">
                <p id="desc-ayuda" className="text-aux text-petroleo-suave">Sin nombres, teléfonos ni direcciones exactas.</p>
                <p id="desc-contador" className={`shrink-0 text-aux tabular-nums ${c.restantes <= 20 ? 'font-bold text-urgencia' : 'text-petroleo-suave'}`}>
                  {c.usados}/{MAX_DESCRIPCION}
                </p>
              </div>
              {personal && <Aviso tipo="error"><p>Parece que escribiste un teléfono o un correo. Quítalo para proteger tu privacidad.</p></Aviso>}
            </div>
          </section>
        )}

        {(elegido || libre) && (
          <section aria-label="Qué se envía" className="flex items-start gap-4 rounded-[20px] bg-agua p-4">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blanco text-turquesa-texto"><Icono nombre="zona" className="h-5 w-5" /></span>
            <div>
              <p className="text-label">Solo sale lo necesario</p>
              <p className="text-aux text-petroleo-suave">
                {celda ? `Tu zona aproximada en ${lugar} (cuadro de unos 1 km)` : `Solo el municipio (${lugar}), sin ubicación`}, la fecha, el tipo de reporte y lo que escribiste. Nunca tu nombre ni tu dirección.
              </p>
            </div>
          </section>
        )}

        {error && <Aviso tipo="error"><p>{error}</p></Aviso>}
        {listo ? (
          <Consentimiento etiquetaBoton="Guardar reporte" etiquetaConEnvio="Enviar reporte" obligatorio guardado={null} pendientes={pendientes} onGuardar={enviar} />
        ) : elegido || (libre && !faltaTexto) ? (
          <p className="contenedor-info" role="status">
            {personal ? 'Quita el dato personal para poder continuar.' : c.excede ? 'La descripción es muy larga. Acórtala para continuar.' : 'Elige qué es lo que viste para continuar.'}
          </p>
        ) : null}
      </div>
    </RequiereMunicipio>
  )
}
