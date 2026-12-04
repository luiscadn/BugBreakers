import { useMemo, useState } from 'react';
import {
  evaluarSintomas, mensajes, preguntasSignosAlarma, preguntasSintomas,
  type IdSignoAlarma, type IdSintoma, type Respuesta3, type RespuestasSintomas, type ResultadoSintomas,
} from '../../logic';
import { Aviso, Boton, Opciones, Pregunta, SI_NO_NOSE } from '../../components/Ui';
import ResultadoSintomasVista from './ResultadoSintomas';

type Paso =
  | { tipo: 'alarma'; id: IdSignoAlarma; pregunta: string; ayuda: string }
  | { tipo: 'sintoma'; id: IdSintoma; pregunta: string; ayuda: string }
  | { tipo: 'edad' } | { tipo: 'sexo' } | { tipo: 'embarazo' } | { tipo: 'dias' };

const vacias = (): RespuestasSintomas => ({
  alarma: Object.fromEntries(preguntasSignosAlarma().map((p) => [p.id, 'no'])) as RespuestasSintomas['alarma'],
  sintomas: Object.fromEntries(preguntasSintomas().map((p) => [p.id, 'no_se'])) as RespuestasSintomas['sintomas'],
  dias_enfermedad: null, edad: null, sexo: 'no_se', embarazo: 'no',
});

const DIAS = [
  { valor: '0', texto: 'Hoy' }, { valor: '1', texto: '1 día' }, { valor: '2', texto: '2 días' },
  { valor: '3', texto: '3 días' }, { valor: '5', texto: '4 a 6 días' }, { valor: '8', texto: '7 días o más' },
  { valor: 'no_se', texto: 'No sé' },
];

export default function Sintomas() {
  const M = mensajes();
  const [empezo, setEmpezo] = useState(false);
  const [r, setR] = useState<RespuestasSintomas>(vacias);
  const [i, setI] = useState(0);
  const [edadTexto, setEdadTexto] = useState('');
  const [resultado, setResultado] = useState<ResultadoSintomas | null>(null);
  const [calculando, setCalculando] = useState(false);

  // Signos de alarma primero; embarazo solo si es mujer.
  const pasos: Paso[] = useMemo(() => [
    ...preguntasSignosAlarma().map((p) => ({ tipo: 'alarma' as const, ...p })),
    { tipo: 'edad' }, { tipo: 'sexo' }, ...(r.sexo === 'f' ? [{ tipo: 'embarazo' as const }] : []),
    ...preguntasSintomas().map((p) => ({ tipo: 'sintoma' as const, ...p })),
    { tipo: 'dias' },
  ], [r.sexo]);

  async function terminar(final: RespuestasSintomas) {
    setCalculando(true);
    setResultado(await evaluarSintomas(final));
    setCalculando(false);
    // Luis: guardarRegistro({ tipo: 'test_sintomas', respuestas: final, resultado }, consentimiento)
  }

  function avanzar(nuevo: RespuestasSintomas, irAlResultado = false) {
    setR(nuevo);
    if (irAlResultado || i + 1 >= pasos.length) void terminar(nuevo);
    else setI(i + 1);
  }

  function reiniciar() {
    setR(vacias()); setI(0); setEdadTexto(''); setResultado(null); setEmpezo(false);
  }

  if (resultado) return <ResultadoSintomasVista r={resultado} onReiniciar={reiniciar} />;
  if (calculando) return <p className="text-lg">Calculando…</p>;

  if (!empezo) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">Revisar mis síntomas</h1>
        <Aviso>{M.inicio_sintomas}</Aviso>
        <Aviso tono="alerta">{M.menor_de_edad}</Aviso>
        <p className="text-slate-600">Primero te preguntamos por señales de peligro. Toma menos de 2 minutos.</p>
        <Boton onClick={() => setEmpezo(true)}>Empezar</Boton>
      </div>
    );
  }

  const p = pasos[i];
  const comun = { paso: i + 1, total: pasos.length, onAtras: i > 0 ? () => setI(i - 1) : () => setEmpezo(false) };

  switch (p.tipo) {
    case 'alarma':
      return (
        <Pregunta {...comun} titulo={p.pregunta} ayuda={p.ayuda}>
          <Opciones<Respuesta3> opciones={SI_NO_NOSE} valor={r.alarma[p.id]} onElegir={(v) =>
            avanzar({ ...r, alarma: { ...r.alarma, [p.id]: v } }, v !== 'no')} />
          {/* "Sí" o "No sé" en una señal de peligro → urgencias de inmediato, sin más preguntas */}
        </Pregunta>
      );
    case 'sintoma':
      return (
        <Pregunta {...comun} titulo={p.pregunta} ayuda={p.ayuda}>
          <Opciones<Respuesta3> opciones={SI_NO_NOSE} valor={r.sintomas[p.id]} onElegir={(v) =>
            avanzar({ ...r, sintomas: { ...r.sintomas, [p.id]: v } })} />
        </Pregunta>
      );
    case 'edad': {
      const n = Number(edadTexto.replace(',', '.'));
      const valida = edadTexto !== '' && n >= 1 && n <= 110;
      return (
        <Pregunta {...comun} titulo="¿Qué edad tiene la persona?" ayuda="En años cumplidos.">
          <input inputMode="numeric" value={edadTexto} onChange={(e) => setEdadTexto(e.target.value.replace(/[^\d]/g, ''))}
            className="min-h-[56px] rounded-xl border-2 border-slate-300 px-4 text-2xl" placeholder="Ej. 34" aria-label="Edad en años" />
          <Boton disabled={!valida} onClick={() => avanzar({ ...r, edad: n })}>Siguiente</Boton>
          <Boton variante="secundario" onClick={() => avanzar({ ...r, edad: 0.5 })}>Es un bebé de menos de 1 año</Boton>
          <Boton variante="secundario" onClick={() => avanzar({ ...r, edad: null })}>No sé</Boton>
        </Pregunta>
      );
    }
    case 'sexo':
      return (
        <Pregunta {...comun} titulo="Sexo de la persona">
          <Opciones opciones={[{ valor: 'f', texto: 'Mujer' }, { valor: 'm', texto: 'Hombre' }, { valor: 'no_se', texto: 'Prefiero no decir' }]}
            valor={r.sexo} onElegir={(v) => avanzar({ ...r, sexo: v as RespuestasSintomas['sexo'], embarazo: v === 'f' ? r.embarazo : 'no' })} />
        </Pregunta>
      );
    case 'embarazo':
      return (
        <Pregunta {...comun} titulo="¿Está en embarazo?">
          <Opciones<Respuesta3> opciones={SI_NO_NOSE} valor={r.embarazo} onElegir={(v) => avanzar({ ...r, embarazo: v })} />
        </Pregunta>
      );
    case 'dias':
      return (
        <Pregunta {...comun} titulo="¿Hace cuántos días empezaron los síntomas?">
          <Opciones opciones={DIAS} valor={r.dias_enfermedad === null ? undefined : String(r.dias_enfermedad)}
            onElegir={(v) => avanzar({ ...r, dias_enfermedad: v === 'no_se' ? null : Number(v) })} />
        </Pregunta>
      );
  }
}
