import { useNavigate } from 'react-router-dom';
import { Boton } from '../components/Ui';

export default function Inicio() {
  const ir = useNavigate();
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">¿Qué quieres hacer?</h1>
      <div className="rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Riesgo de dengue en mi zona</h2>
        <p className="text-slate-600">Responde 10 preguntas sobre tu casa y tu barrio. Te decimos el riesgo de brote y qué hacer.</p>
        <Boton onClick={() => ir('/lugar')}>Revisar mi zona</Boton>
      </div>
      <div className="rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Tengo síntomas</h2>
        <p className="text-slate-600">Menos de 2 minutos. Te decimos si debes ir a urgencias, consultar hoy o vigilar.</p>
        <Boton onClick={() => ir('/sintomas')}>Revisar mis síntomas</Boton>
      </div>
      <p className="text-sm text-slate-500">Funciona sin internet.</p>
    </div>
  );
}
