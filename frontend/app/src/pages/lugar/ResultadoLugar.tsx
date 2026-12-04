import type { ResultadoLugar } from '../../logic';
import { Aviso, Boton, Semaforo } from '../../components/Ui';

const VISTA = {
  bajo: { color: 'verde', icono: '🟢', titulo: 'Riesgo bajo' },
  medio: { color: 'amarillo', icono: '🟡', titulo: 'Riesgo medio' },
  alto: { color: 'rojo', icono: '🔴', titulo: 'Riesgo alto' },
} as const;

export default function ResultadoLugarVista({ r, municipio, onReiniciar }: { r: ResultadoLugar; municipio: string; onReiniciar: () => void }) {
  const v = VISTA[r.nivel];
  const fecha = new Date(r.fecha_dato).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-slate-600">Riesgo de brote en las próximas 2 a 4 semanas · <strong>{municipio}</strong></p>
      <Semaforo color={v.color} icono={v.icono} titulo={v.titulo} detalle={r.frecuencia.texto} />
      {r.explicacion_ajustes.map((t) => <Aviso key={t}>{t}</Aviso>)}
      {r.factores.length > 0 && (
        <section>
          <h2 className="text-lg font-bold mb-2">Lo que más pesa</h2>
          <ul className="list-disc pl-6 space-y-1">{r.factores.map((f) => <li key={f.variable}>{f.texto}</li>)}</ul>
          <p className="text-xs text-slate-500 mt-1">Son asociaciones, no causas.</p>
        </section>
      )}
      <section>
        <h2 className="text-lg font-bold mb-2">Qué hacer</h2>
        <ol className="space-y-2">
          {r.precauciones.map((p, n) => (
            <li key={p.id} className="flex gap-3 rounded-xl border border-slate-200 p-3">
              <span className="font-bold text-teal-700">{n + 1}</span><span>{p.texto}</span>
            </li>
          ))}
        </ol>
      </section>
      {r.mensajes.map((m) => <Aviso key={m} tono="alerta">{m}</Aviso>)}
      <p className="text-xs text-slate-400">Datos del {fecha} · semana {r.semana_epi} · modelo {r.version_modelo} · reglas {r.version_reglas}</p>
      <Boton variante="secundario" onClick={onReiniciar}>Volver a empezar</Boton>
    </div>
  );
}
