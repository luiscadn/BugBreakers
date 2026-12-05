import { Link, Route, Routes } from 'react-router-dom'
import EstadoVacio from './components/EstadoVacio'
import Layout from './components/Layout'
import Centros from './pages/centros/Centros'
import Chat from './pages/chat/Chat'
import MapaDepartamento from './pages/centros/MapaDepartamento'
import Inicio from './pages/inicio/Inicio'
import CuestionarioLugar from './pages/lugar/CuestionarioLugar'
import ResultadoLugar from './pages/lugar/ResultadoLugar'
import RondaPantalla from './pages/lugar/Ronda'
import MisDatos from './pages/mis-datos/MisDatos'
import Reportar from './pages/reportes/Reportar'
import CuestionarioSintomas from './pages/sintomas/CuestionarioSintomas'
import IntroSintomas from './pages/sintomas/IntroSintomas'
import ResultadoSintomas from './pages/sintomas/ResultadoSintomas'
import SeguimientoPantalla from './pages/sintomas/Seguimiento'

const NoEncontrada = () => (
  <div className="space-y-6 pt-4">
    <h1>No encontramos esa página</h1>
    <EstadoVacio titulo="El enlace no lleva a ninguna pantalla" icono="buscar"
      accion={<Link to="/" className="btn btn-primario">Ir al inicio</Link>}>
      <p>Puede que esté mal escrito o que la página ya no exista. Desde el inicio llegas a todo lo demás.</p>
    </EstadoVacio>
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
        <Route path="zancu" element={<Chat />} />
        <Route path="seguimiento" element={<SeguimientoPantalla />} />
        <Route path="ronda" element={<RondaPantalla />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  )
}
