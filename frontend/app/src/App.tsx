import { Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Centros from './pages/centros/Centros'
import MapaDepartamento from './pages/centros/MapaDepartamento'
import Inicio from './pages/inicio/Inicio'
import CuestionarioLugar from './pages/lugar/CuestionarioLugar'
import ResultadoLugar from './pages/lugar/ResultadoLugar'
import MisDatos from './pages/mis-datos/MisDatos'
import Reportar from './pages/reportes/Reportar'
import CuestionarioSintomas from './pages/sintomas/CuestionarioSintomas'
import IntroSintomas from './pages/sintomas/IntroSintomas'
import ResultadoSintomas from './pages/sintomas/ResultadoSintomas'

const NoEncontrada = () => (
  <div className="tarjeta space-y-3 text-center">
    <h1 className="text-xl font-bold">No encontramos esa página</h1>
    <Link to="/" className="btn btn-primario">Ir al inicio</Link>
  </div>
)

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="lugar" element={<CuestionarioLugar />} />
        <Route path="lugar/resultado" element={<ResultadoLugar />} />
        <Route path="sintomas" element={<IntroSintomas />} />
        <Route path="sintomas/preguntas" element={<CuestionarioSintomas />} />
        <Route path="sintomas/resultado" element={<ResultadoSintomas />} />
        <Route path="centros" element={<Centros />} />
        <Route path="mapa" element={<MapaDepartamento />} />
        <Route path="reportar" element={<Reportar />} />
        <Route path="mis-datos" element={<MisDatos />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  )
}
