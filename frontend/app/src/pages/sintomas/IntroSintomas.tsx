import { Link } from 'react-router-dom'
import { Aviso, TEXTOS } from '../../components/Avisos'
import RequiereMunicipio from '../../components/RequiereMunicipio'

export default function IntroSintomas() {
  return (
    <RequiereMunicipio>
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold">Cuestionario de síntomas</h1>
        <Aviso tipo="alerta"><strong>{TEXTOS.inicioSintomas}</strong></Aviso>
        <section className="tarjeta space-y-2">
          <p>Son preguntas de <strong>sí, no o no sé</strong>. Toma menos de 2 minutos.</p>
          <p>Primero te preguntamos por signos de alarma. Si tienes alguno, te decimos de inmediato que vayas a urgencias.</p>
          <p className="text-sm text-slate-700">{TEXTOS.menor}</p>
        </section>
        <Link to="/sintomas/preguntas" className="btn btn-primario">Empezar</Link>
        <p className="text-center text-sm text-slate-600">Si te cuesta respirar o te sientes muy mal, no esperes: llama al <a href="tel:123" className="font-bold underline">123</a>.</p>
      </div>
    </RequiereMunicipio>
  )
}
