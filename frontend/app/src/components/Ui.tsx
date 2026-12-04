import type { ReactNode } from 'react';

export function Boton({ children, onClick, variante = 'primario', disabled }: {
  children: ReactNode; onClick?: () => void; variante?: 'primario' | 'secundario'; disabled?: boolean;
}) {
  const estilo = variante === 'primario'
    ? 'bg-teal-700 text-white active:bg-teal-800 disabled:bg-slate-300'
    : 'bg-white text-teal-800 border-2 border-teal-700 active:bg-teal-50';
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`w-full min-h-[52px] rounded-xl px-4 text-lg font-semibold ${estilo}`}>
      {children}
    </button>
  );
}

/** Opciones grandes, una por fila (mínimo 44 px de alto). */
export function Opciones<T extends string>({ opciones, valor, onElegir }: {
  opciones: { valor: T; texto: string }[]; valor?: T; onElegir: (v: T) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {opciones.map((o) => (
        <button key={o.valor} type="button" onClick={() => onElegir(o.valor)}
          className={`min-h-[56px] rounded-xl border-2 px-4 text-left text-lg font-medium ${
            valor === o.valor ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-300 bg-white'}`}>
          {o.texto}
        </button>
      ))}
    </div>
  );
}

export const SI_NO_NOSE = [
  { valor: 'si' as const, texto: 'Sí' },
  { valor: 'no' as const, texto: 'No' },
  { valor: 'no_se' as const, texto: 'No sé' },
];

export function Pregunta({ paso, total, titulo, ayuda, children, onAtras }: {
  paso: number; total: number; titulo: string; ayuda?: string; children: ReactNode; onAtras?: () => void;
}) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center justify-between text-sm text-slate-500">
        {onAtras ? <button type="button" onClick={onAtras} className="min-h-[44px] pr-4 underline">Atrás</button> : <span />}
        <span>Pregunta {paso} de {total}</span>
      </div>
      <div className="h-2 rounded bg-slate-200"><div className="h-2 rounded bg-teal-600" style={{ width: `${(paso / total) * 100}%` }} /></div>
      <h2 className="text-2xl font-bold leading-snug">{titulo}</h2>
      {ayuda && <p className="text-slate-600">{ayuda}</p>}
      {children}
    </section>
  );
}

export function Aviso({ children, tono = 'info' }: { children: ReactNode; tono?: 'info' | 'alerta' | 'peligro' }) {
  const t = { info: 'bg-slate-100 text-slate-800', alerta: 'bg-amber-50 text-amber-900 border-amber-300', peligro: 'bg-red-50 text-red-900 border-red-300' }[tono];
  return <div className={`rounded-xl border px-4 py-3 ${t}`}>{children}</div>;
}

/** Nivel con color Y texto (el color nunca va solo). */
export function Semaforo({ color, icono, titulo, detalle }: {
  color: 'verde' | 'amarillo' | 'rojo'; icono: string; titulo: string; detalle?: string;
}) {
  const c = { verde: 'bg-green-100 border-green-600 text-green-900', amarillo: 'bg-amber-100 border-amber-500 text-amber-950', rojo: 'bg-red-100 border-red-600 text-red-900' }[color];
  return (
    <div className={`rounded-2xl border-4 p-5 ${c}`} role="status">
      <div className="text-3xl" aria-hidden>{icono}</div>
      <div className="text-2xl font-extrabold mt-1">{titulo}</div>
      {detalle && <div className="mt-1 text-lg">{detalle}</div>}
    </div>
  );
}
