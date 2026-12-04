import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

const tab = ({ isActive }: { isActive: boolean }) =>
  `flex-1 min-h-[56px] flex flex-col items-center justify-center text-sm font-medium ${
    isActive ? 'text-teal-700' : 'text-slate-500'
  }`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto bg-white">
      <header className="sticky top-0 z-10 bg-teal-700 text-white px-4 py-3 flex items-center justify-between">
        <span className="font-bold text-lg">Alerta Dengue</span>
        {/* Luis: municipio actual y "N pendientes por enviar" (suscribirPendientes) */}
        <span className="text-sm opacity-90">0 pendientes</span>
      </header>
      <main className="flex-1 px-4 py-5 pb-24">{children}</main>
      <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white border-t border-slate-200 flex">
        <NavLink to="/" end className={tab}>Inicio</NavLink>
        <NavLink to="/lugar" className={tab}>Mi zona</NavLink>
        <NavLink to="/sintomas" className={tab}>Síntomas</NavLink>
      </nav>
    </div>
  );
}
