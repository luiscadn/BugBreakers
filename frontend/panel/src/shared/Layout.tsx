import { Outlet } from 'react-router-dom'
import BarraNavegacion from './ui/BarraNavegacion'
import Asistente from '../features/asistente/Asistente'

export default function Layout() {
  return (
    <div className="app">
      <BarraNavegacion />
      <main className="contenido">
        <Outlet />
      </main>
      <Asistente />
    </div>
  )
}
