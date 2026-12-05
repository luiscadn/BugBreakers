import { Link } from 'react-router-dom'
import { TEXTOS } from '../../components/Avisos'
import { Icono, type NombreIcono } from '../../components/Iconos'
import RequiereMunicipio from '../../components/RequiereMunicipio'

const PASOS: { i: NombreIcono; t: string }[] = [
  { i: 'alerta', t: 'Primero te preguntamos por signos de alarma. Si hay alguno, te decimos de inmediato que vayas a urgencias.' },
  { i: 'sintomas', t: 'Después, por tus síntomas, hace cuántos días empezaron y tu edad.' },
  { i: 'info', t: 'Son pocas preguntas de sí, no o no sé. Toma menos de 2 minutos.' },
]

export default function IntroSintomas() {
  return (
    <RequiereMunicipio>
      <div className="flex min-h-[calc(100dvh-15rem)] flex-col">
        <h1 className="pt-4 text-display">Revisemos cómo te sientes</h1>
        <p className="mt-3 rounded-contenedor bg-agua p-5 font-bold">{TEXTOS.inicioSintomas}</p>

        <h2 className="mt-8 text-h3">Qué va a pasar</h2>
        <ul className="mt-3">
          {PASOS.map((p) => (
            <li key={p.t} className="flex items-start gap-4 border-b border-petroleo/10 py-3 last:border-b-0">
              <Icono nombre={p.i} className="mt-0.5 h-6 w-6 shrink-0 text-turquesa" />
              <span>{p.t}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-aux text-petroleo-suave">{TEXTOS.menor}</p>

        <div className="mt-auto space-y-3 pt-8">
          <Link to="/sintomas/preguntas" className="btn btn-primario">Empezar</Link>
          <a href="tel:123" className="btn btn-urgente"><Icono nombre="telefono" /> Me siento muy mal: llamar al 123</a>
        </div>
      </div>
    </RequiereMunicipio>
  )
}
