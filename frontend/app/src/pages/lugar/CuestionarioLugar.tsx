import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Aviso } from '../../components/Avisos'
import { aRespuestasLugar } from '../../components/cuestionarios'
import Flujo, { leerAvance, type Pregunta, type Valores } from '../../components/Flujo'
import { aPaqueteLogica } from '../../components/paquete'
import { Icono, type NombreIcono } from '../../components/Iconos'
import { LOGO_SRC } from '../../components/Logo'
import Ondas from '../../components/Ondas'
import BotonEscuchar, { armarLectura } from '../../components/Voz'
import RequiereMunicipio from '../../components/RequiereMunicipio'
import { evaluarLugar, mensajes, ModeloNoDisponible, paqueteMunicipio } from '../../services'
import { titulo } from '../../api/municipios'
import { useApp } from '../../state/AppState'

const SNS = [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }, { valor: 'no_se', etiqueta: 'No sé' }]

const ENTORNO = 'Tu casa y tu entorno'
const CLIMA = 'El clima'

// 5 pasos: zona, lo que hay en la casa o cerca (6 variables en una pantalla de imágenes), lluvia, calor y casos cerca.
const PREGUNTAS: Pregunta[] = [
  { tipo: 'opciones', id: 'zona', titulo: '¿Vives en zona urbana o rural?', seccion: 'Tu zona', icono: 'zona', disposicion: 'cuadricula', opciones: [
    { valor: 'urbana', etiqueta: 'Urbana', detalle: 'Pueblo o ciudad', ilustracion: 'ciudad' },
    { valor: 'rural', etiqueta: 'Rural', detalle: 'Vereda o campo', ilustracion: 'campo' }] },
  { tipo: 'multiple', id: 'entorno', titulo: '¿Qué hay en tu casa o cerca?', ayuda: 'Toca todo lo que veas en tu casa, tu patio o tu cuadra.', seccion: ENTORNO, icono: 'gota', opciones: [
    { id: 'agua_almacenada', etiqueta: 'Tanques o canecas con agua', ilustracion: 'tanque' },
    { id: 'llantas', etiqueta: 'Llantas viejas', ilustracion: 'llanta' },
    { id: 'recipientes', etiqueta: 'Baldes, botellas o materas', ilustracion: 'recipientes' },
    { id: 'basura', etiqueta: 'Basura acumulada', ilustracion: 'basura' },
    { id: 'vegetacion', etiqueta: 'Maleza o monte espeso', ilustracion: 'maleza' },
    { id: 'cortes_agua', etiqueta: 'Cortes de agua en el barrio', ilustracion: 'cortes' },
  ] },
  { tipo: 'opciones', id: 'lluvia_2s', titulo: '¿Cuánto llovió en las últimas 2 semanas?', seccion: CLIMA, icono: 'lluvia', disposicion: 'cuadricula', opciones: [
    { valor: 'nada', etiqueta: 'Nada', escala: 0 }, { valor: 'poca', etiqueta: 'Poca', escala: 1 },
    { valor: 'normal', etiqueta: 'Lo normal', escala: 2 }, { valor: 'mucha', etiqueta: 'Mucha', escala: 3 }] },
  { tipo: 'opciones', id: 'calor', titulo: '¿Has sentido más o menos calor de lo normal?', seccion: CLIMA, icono: 'sol', disposicion: 'cuadricula', opciones: [
    { valor: 'menos', etiqueta: 'Menos calor', escala: 1, icono: 'termometro' }, { valor: 'igual', etiqueta: 'Igual que siempre', escala: 2, icono: 'termometro' },
    { valor: 'mas', etiqueta: 'Más calor', escala: 3, icono: 'termometro' }] },
  { tipo: 'opciones', id: 'casos_cerca', titulo: '¿Sabes de casos de dengue cerca de ti?', ayuda: 'En tu familia, barrio o vereda.', seccion: 'Tu comunidad', icono: 'personas', opciones: SNS },
]

const TEMAS: { i: NombreIcono; t: string; d: string }[] = [
  { i: 'gota', t: 'Tu casa y tu entorno', d: 'Agua guardada, llantas, basura y recipientes' },
  { i: 'lluvia', t: 'El clima', d: 'Lluvia y calor de las últimas semanas' },
  { i: 'personas', t: 'Tu comunidad', d: 'Si sabes de casos cerca' },
]

const AVANCE = 'lugar'

type Estado = { tipo: 'calculando' } | { tipo: 'error'; texto: string }

export default function CuestionarioLugar() {
  const nav = useNavigate()
  const { municipio } = useApp()
  const [estado, setEstado] = useState<Estado | null>(null)
  // Si venía respondiendo y cambió de pestaña, vuelve directo a donde iba.
  const [empezo, setEmpezo] = useState(() => leerAvance(AVANCE) !== null)
  const [intento, setIntento] = useState(0)

  const terminar = async (v: Valores) => {
    if (!municipio) return
    setEstado({ tipo: 'calculando' })
    const respuestas = aRespuestasLugar(v, municipio.cod)
    try {
      // Offline-first: caché en IndexedDB, red si hay internet. El paquete trae lo que necesita el modelo.
      const { paquete } = await paqueteMunicipio(municipio.cod)
      if (!paquete) {
        setEstado({ tipo: 'error', texto: 'Sin internet y sin datos guardados de tu municipio. Abre la app una vez con internet para poder calcular el riesgo sin conexión.' })
        return
      }
      const resultado = await evaluarLugar(respuestas, aPaqueteLogica(paquete))
      nav('/lugar/resultado', { state: { respuestas, resultado }, replace: true })
    } catch (e) {
      setEstado({
        tipo: 'error',
        texto: e instanceof ModeloNoDisponible ? mensajes().modelo_no_disponible : 'No pudimos calcular el riesgo. Intenta de nuevo.',
      })
    }
  }

  return (
    <RequiereMunicipio>
      {estado?.tipo === 'calculando' && (
        <div role="status" className="flex flex-col items-center pt-10 text-center">
          <div className="relative flex h-64 w-64 items-center justify-center">
            <Ondas animadas color="#287C79" className="absolute inset-0" />
            <img src={LOGO_SRC} alt="" width={96} height={121} className="logo-entra relative" />
          </div>
          <p className="font-display text-h2">Calculando el riesgo de tu zona…</p>
          <p className="mt-2 text-petroleo-suave">Cruzamos tus respuestas con el modelo y los datos de {municipio ? titulo(municipio.nombre) : 'tu municipio'}. Todo pasa en tu teléfono.</p>
        </div>
      )}
      {estado?.tipo === 'error' && (
        <div className="space-y-4 pt-4">
          <h1>No pudimos calcular el riesgo</h1>
          <Aviso tipo="error">{estado.texto}</Aviso>
          <button type="button" className="btn btn-primario" onClick={() => { setEstado(null); setEmpezo(true); setIntento((n) => n + 1) }}>Volver a intentar</button>
          <Link to="/" className="btn btn-secundario">Volver al inicio</Link>
        </div>
      )}
      {estado === null && !empezo && (
        <div className="space-y-6 pb-24">
          <section className="bloque-marca sube-suave px-6 pb-7 pt-7">
            <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
            <div className="relative">
              <div className="flex items-center justify-between gap-3"><span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brote text-petroleo"><Icono nombre="zona" /></span><BotonEscuchar texto={armarLectura(['Evalúa tu casa y tu barrio', 'Son 5 pasos con imágenes y toma un minuto', 'Te preguntaremos por tu casa y tu entorno, el clima y tu comunidad', 'Toca Empezar'])} oscuro /></div>
              <h1 className="mt-4 text-display">Evalúa tu casa y tu barrio</h1>
              <p className="mt-3 text-marfil/85">
                Con imágenes y sin escribir. Ajustamos el riesgo de {municipio ? titulo(municipio.nombre) : 'tu municipio'} a lo que pasa donde vives y te damos un plan de acción para esta semana.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 rounded-pill bg-marfil/10 px-3 py-1 text-aux text-marfil/85"><Icono nombre="info" className="h-4 w-4" />5 pasos, 1 minuto</span>
                <span className="inline-flex items-center gap-2 rounded-pill bg-marfil/10 px-3 py-1 text-aux text-marfil/85"><Icono nombre="nube" className="h-4 w-4" />Sin internet</span>
              </div>
            </div>
          </section>

          <section aria-labelledby="temas" className="tarjeta p-5">
            <h2 id="temas" className="text-h3">Te preguntaremos por</h2>
            <ul className="mt-4 space-y-4">
              {TEMAS.map((t) => (
                <li key={t.t} className="flex items-center gap-4">
                  <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-agua text-turquesa-texto"><Icono nombre={t.i} /></span>
                  <span><span className="block text-label">{t.t}</span><span className="block text-aux text-petroleo-suave">{t.d}</span></span>
                </li>
              ))}
            </ul>
          </section>
          <p className="flex items-start gap-3 text-aux text-petroleo-suave"><Icono nombre="escudo" className="h-5 w-5 shrink-0" />Tus respuestas se quedan en tu teléfono, salvo que decidas compartirlas al final.</p>

          <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-1/2 z-20 w-full max-w-[480px] -translate-x-1/2 border-t border-petroleo/[.06] bg-marfil/90 px-5 py-3 backdrop-blur-md">
            <button type="button" className="btn btn-primario" onClick={() => setEmpezo(true)}>Empezar</button>
          </div>
        </div>
      )}
      {estado === null && empezo && (
        <Flujo key={intento} guardarComo={AVANCE} nombre="Cuestionario del lugar" preguntas={PREGUNTAS} onCancelar={() => setEmpezo(false)} onTerminar={terminar} />
      )}
    </RequiereMunicipio>
  )
}
