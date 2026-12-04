import { useEffect, useState } from 'react';
import { evaluarLugar, mensajes, ModeloNoDisponible, type PaqueteMunicipio, type Respuesta3, type RespuestasLugar, type ResultadoLugar } from '../../logic';
import { paqueteMunicipio, ubicacionActual } from '../../offline/mock'; // Luis: cambiar a '../../offline'
import { Aviso, Boton, Opciones, Pregunta, SI_NO_NOSE } from '../../components/Ui';
import ResultadoLugarVista from './ResultadoLugar';

type Campo = Exclude<keyof RespuestasLugar, 'cod_divipola'>;
interface PasoLugar { campo: Campo; titulo: string; ayuda?: string; opciones: { valor: string; texto: string }[] }

const PASOS: PasoLugar[] = [
  { campo: 'zona', titulo: '¿Vives en zona urbana o rural?', opciones: [{ valor: 'urbana', texto: 'Urbana (pueblo o ciudad)' }, { valor: 'rural', texto: 'Rural (campo, vereda)' }] },
  { campo: 'agua_almacenada', titulo: '¿Guardan agua en tanques, baldes o albercas?', opciones: SI_NO_NOSE },
  { campo: 'cortes_agua', titulo: '¿Hay cortes de agua frecuentes?', ayuda: 'Por ejemplo, varias veces al mes.', opciones: SI_NO_NOSE },
  { campo: 'llantas', titulo: '¿Hay llantas al aire libre en tu casa o cerca?', opciones: SI_NO_NOSE },
  { campo: 'basura', titulo: '¿Hay basura acumulada cerca de tu casa?', opciones: SI_NO_NOSE },
  { campo: 'recipientes', titulo: '¿Hay recipientes destapados que juntan agua de lluvia?', ayuda: 'Tapas, botellas, materas, latas.', opciones: SI_NO_NOSE },
  { campo: 'vegetacion', titulo: '¿Hay plantas o maleza donde se queda agua quieta?', opciones: SI_NO_NOSE },
  { campo: 'lluvia_2s', titulo: '¿Cuánto ha llovido en las últimas 2 semanas?', opciones: [{ valor: 'nada', texto: 'Nada' }, { valor: 'poca', texto: 'Poco' }, { valor: 'normal', texto: 'Lo normal' }, { valor: 'mucha', texto: 'Mucho' }] },
  { campo: 'calor', titulo: '¿Ha hecho más calor que de costumbre?', opciones: [{ valor: 'menos', texto: 'Menos calor' }, { valor: 'igual', texto: 'Igual' }, { valor: 'mas', texto: 'Más calor' }] },
  { campo: 'casos_cerca', titulo: '¿Sabes de casos de dengue cerca de ti?', ayuda: 'En tu casa, tu cuadra o tu barrio, en el último mes.', opciones: SI_NO_NOSE },
];

const INICIAL: RespuestasLugar = {
  cod_divipola: '', zona: 'urbana', agua_almacenada: 'no_se', cortes_agua: 'no_se', llantas: 'no_se', basura: 'no_se',
  recipientes: 'no_se', vegetacion: 'no_se', lluvia_2s: 'normal', calor: 'igual', casos_cerca: 'no_se',
};

export default function Lugar() {
  const [paquete, setPaquete] = useState<PaqueteMunicipio | null>(null);
  const [r, setR] = useState<RespuestasLugar>(INICIAL);
  const [i, setI] = useState(0);
  const [resultado, setResultado] = useState<ResultadoLugar | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Juan José: pantalla de elegir municipio o "usar mi ubicación"
    ubicacionActual().then((u) => paqueteMunicipio(u.cod_divipola)).then(setPaquete);
  }, []);

  async function terminar(final: RespuestasLugar) {
    if (!paquete) return;
    try {
      setResultado(await evaluarLugar({ ...final, cod_divipola: paquete.cod_divipola }, paquete));
    } catch (e) {
      setError(e instanceof ModeloNoDisponible ? mensajes().modelo_no_disponible : String(e));
    }
  }

  if (error) return <Aviso tono="alerta">{error}</Aviso>;
  if (resultado && paquete) return <ResultadoLugarVista r={resultado} municipio={paquete.nombre} onReiniciar={() => { setResultado(null); setI(0); setR(INICIAL); }} />;
  if (!paquete) return <p>Cargando datos del municipio…</p>;

  const p = PASOS[i];
  return (
    <Pregunta paso={i + 1} total={PASOS.length} titulo={p.titulo} ayuda={p.ayuda} onAtras={i > 0 ? () => setI(i - 1) : undefined}>
      {i === 0 && <p className="text-slate-600">Municipio: <strong>{paquete.nombre}</strong></p>}
      <Opciones opciones={p.opciones} valor={r[p.campo] as string} onElegir={(v) => {
        const nuevo = { ...r, [p.campo]: v as Respuesta3 } as RespuestasLugar;
        setR(nuevo);
        if (i + 1 < PASOS.length) setI(i + 1); else void terminar(nuevo);
      }} />
    </Pregunta>
  );
}

