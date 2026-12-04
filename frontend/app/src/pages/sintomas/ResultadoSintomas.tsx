import { mensajes, type ResultadoSintomas } from '../../logic';
import { Aviso, Boton, Semaforo } from '../../components/Ui';

const VISTA = {
  urgencias: { color: 'rojo', icono: '🚨', titulo: 'Ve a urgencias ahora' },
  consulta_hoy: { color: 'amarillo', icono: '🏥', titulo: 'Consulta hoy' },
  consulta_vigila: { color: 'verde', icono: '👀', titulo: 'Consulta y vigila' },
} as const;

export default function ResultadoSintomasVista({ r, onReiniciar }: { r: ResultadoSintomas; onReiniciar: () => void }) {
  const M = mensajes();
  const v = VISTA[r.nivel];
  // El primer mensaje es el del nivel; el resto (ajuste, prueba, no diagnóstico, no AINES) va abajo.
  const [principal, ...resto] = r.mensajes;
  return (
    <div className="flex flex-col gap-4">
      <Semaforo color={v.color} icono={v.icono} titulo={v.titulo} detalle={principal} />
      {r.nivel === 'urgencias' && (
        <>
          <a href="tel:123" className="min-h-[56px] rounded-xl bg-red-700 text-white text-xl font-bold flex items-center justify-center">
            Llamar al 123
          </a>
          {/* Juan José: lista de centros cercanos con urgencias */}
        </>
      )}
      {resto.filter((m) => m !== M.no_diagnostico && m !== M.no_aines).map((m) => (
        <Aviso key={m} tono={m === M.recomienda_prueba ? 'alerta' : 'info'}>{m}</Aviso>
      ))}
      {r.nivel !== 'urgencias' && (
        <Aviso tono="alerta">
          <strong>Ve a urgencias si aparece:</strong> dolor de estómago fuerte, vómito que no para, sangrado,
          mucho sueño o confusión, mareo al pararte o dificultad para respirar.
        </Aviso>
      )}
      <Aviso tono="peligro"><strong>{M.no_aines}</strong></Aviso>
      <Aviso>{M.no_diagnostico}</Aviso>
      <p className="text-xs text-slate-400">Modelo {r.version_modelo} · reglas {r.version_reglas}</p>
      <Boton variante="secundario" onClick={onReiniciar}>Volver a empezar</Boton>
    </div>
  );
}
