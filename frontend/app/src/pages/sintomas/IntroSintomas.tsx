import { Link } from 'react-router-dom'
import { TEXTOS } from '../../components/Avisos'
import { Icono, type NombreIcono } from '../../components/Iconos'
import RequiereMunicipio from '../../components/RequiereMunicipio'

const PASOS: { i: NombreIcono; t: string }[] = [
  { i: 'alerta', t: 'Primero, signos de alarma. Si hay alguno, te decimos de inmediato que vayas a urgencias.' },
  { i: 'sintomas', t: 'Después, tus síntomas, hace cuántos días empezaron y tu edad.' },
  { i: 'info', t: 'Son pocas preguntas de sí, no o no sé. Toma menos de 2 minutos.' },
]

export default function IntroSintomas() {
  return (
    <RequiereMunicipio>
      <div className="pb-20">
        <h1 className="text-display">Revisemos cómo te sientes</h1>
        <p className="mt-3 font-bold">{TEXTOS.inicioSintomas}</p>
        {/* Salida urgente visible desde el primer momento, sin competir con "Empezar" (ley de Hick). */}
        <a
          href="tel:123"
          className="mt-4 flex min-h-tactil items-center gap-3 rounded-control bg-urgencia-fondo px-4 py-3 font-bold text-urgencia"
        >
          <Icono nombre="telefono" className="h-6 w-6 shrink-0" />
          <span>¿Te sientes muy mal? Llama al 123</span>
        </a>

        <ul className="mt-4">
          {PASOS.map((p) => (
            <li key={p.t} className="flex items-start gap-4 border-b border-petroleo/10 py-3 last:border-b-0">
              <Icono nombre={p.i} className="mt-0.5 h-6 w-6 shrink-0 text-turquesa-texto" />
              <span>{p.t}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-aux text-petroleo-suave">{TEXTOS.menor}</p>

      </div>

      {/* Barra de acción fija sobre la navegación inferior: "Empezar" siempre a la vista. */}
      <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-1/2 z-20 w-full max-w-[480px] -translate-x-1/2 border-t border-petroleo/10 bg-marfil px-5 py-3">
        <Link to="/sintomas/preguntas" className="btn btn-primario">Empezar</Link>
      </div>
    </RequiereMunicipio>
  )
}
