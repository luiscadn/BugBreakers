import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './shared/Layout'
import { RutaProtegida } from './shared/sesion'
import LoginPage from './features/auth/LoginPage'
import ResumenPage from './features/resumen/ResumenPage'
// El mapa (MapLibre + deck.gl, unos 2 MB) se descarga solo al abrirlo.
const RankingMapaPage = lazy(() => import('./features/ranking-mapa/RankingMapaPage'))
import EstadisticasPage from './features/estadisticas/EstadisticasPage'
import ReportesPage from './features/gestion-reportes/ReportesPage'
import SerieMunicipioPage from './features/serie-municipio/SerieMunicipioPage'
import ExportarPage from './features/exportar/ExportarPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RutaProtegida />}>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/resumen" replace />} />
          <Route path="/resumen" element={<ResumenPage />} />
          <Route path="/mapa" element={<Suspense fallback={<p>Cargando el mapa…</p>}><RankingMapaPage /></Suspense>} />
          <Route path="/estadisticas" element={<EstadisticasPage />} />
          <Route path="/reportes" element={<ReportesPage />} />
          <Route path="/municipio/:cod?" element={<SerieMunicipioPage />} />
          <Route path="/exportar" element={<ExportarPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/resumen" replace />} />
    </Routes>
  )
}
