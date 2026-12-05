import { Outlet } from 'react-router-dom'
import BarraNavegacion from './ui/BarraNavegacion'

export default function Layout() {
  return (
    <div className="app">
      <BarraNavegacion />
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}
