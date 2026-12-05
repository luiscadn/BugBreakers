import { Link, Navigate } from 'react-router-dom'
import { leerAvance } from '../../components/Flujo'
import { TEXTOS } from '../../components/Avisos'
import { Icono, type NombreIcono } from '../../components/Iconos'
import Ondas from '../../components/Ondas'
import BotonEscuchar, { armarLectura } from '../../components/Voz'
import RequiereMunicipio from '../../components/RequiereMunicipio'

const PASOS: { i: NombreIcono; t: string }[] = [
  { i: 'alerta', t: 'Primero, signos de alarma. Si hay alguno, te decimos de inmediato que vayas a urgencias.' },
  { i: 'sintomas', t: 'Después, tus síntomas, hace cuántos días empezaron y tu edad.' },
  { i: 'info', t: 'Son pocas preguntas de sí, no o no sé. Toma menos de 2 minutos.' },
]

export default function IntroSintomas() {
  // Si venía respondiendo y cambió de pestaña, vuelve directo a la pregunta donde iba.
  if (leerAvance('sintomas')) return <Navigate to="/sintomas/preguntas" replace />
  return (
    <RequiereMunicipio>
      <div className="space-y-6 pb-24">
        <section className="bloque-marca sube-suave px-6 pb-7 pt-7">
          <Ondas className="absolute -right-28 -top-28 h-80 w-80" />
          <div className="relative">
            <div className="flex items-center justify-between gap-3"><span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brote text-petroleo"><Icono nombre="sintomas" /></span><BotonEscuchar texto={armarLectura(['Revisemos cómo te sientes', TEXTOS.inicioSintomas, 'Primero te preguntamos por signos de alarma. Toma menos de 2 minutos. Si te sientes muy mal, llama al 123', TEXTOS.menor, 'Toca Empezar'])} oscuro /></div>
            <h1 className="mt-4 text-display">Revisemos cómo te sientes</h1>
            <p className="mt-3 text-marfil/85">{TEXTOS.inicioSintomas}</p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-pill bg-marfil/10 px-3 py-1 text-aux text-marfil/85">
              <Icono nombre="info" className="h-4 w-4" />Menos de 2 minutos
            </p>
          </div>
        </section>

        {/* Salida urgente visible desde el primer momento, sin competir con "Empezar" (ley de Hick). */}
        <a href="tel:123" className="flex items-center gap-3 rounded-[20px] bg-urgencia-fondo p-4 text-petroleo no-underline">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-urgencia text-blanco"><Icono nombre="telefono" className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-label">¿Te sientes muy mal?</span>
            <span className="block text-aux text-petroleo-suave">No esperes: llama al <strong className="text-urgencia">123</strong>.</span>
          </span>
        </a>

        <section aria-labelledby="como" className="tarjeta p-5">
          <h2 id="como" className="text-h3">Cómo funciona</h2>
          <ol className="mt-4 space-y-4">
            {PASOS.map((p, n) => (
              <li key={p.t} className="flex items-start gap-4">
                <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-agua font-display text-label text-petroleo">{n + 1}</span>
                <span className="pt-0.5">{p.t}</span>
              </li>
            ))}
          </ol>
        </section>
        <p className="flex items-start gap-3 text-aux text-petroleo-suave"><Icono nombre="personas" className="h-5 w-5 shrink-0" />{TEXTOS.menor}</p>
      </div>

      {/* Barra de acción fija sobre la navegación inferior: "Empezar" siempre a la vista. */}
      <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-1/2 z-20 w-full max-w-[480px] -translate-x-1/2 border-t border-petroleo/[.06] bg-marfil/90 px-5 py-3 backdrop-blur-md">
        <Link to="/sintomas/preguntas" className="btn btn-primario">Empezar</Link>
      </div>
    </RequiereMunicipio>
  )
}
