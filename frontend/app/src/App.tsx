import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Inicio from './pages/Inicio';
import Lugar from './pages/lugar/Lugar';
import Sintomas from './pages/sintomas/Sintomas';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/lugar" element={<Lugar />} />
        <Route path="/sintomas" element={<Sintomas />} />
        <Route path="*" element={<Inicio />} />
      </Routes>
    </Layout>
  );
}
