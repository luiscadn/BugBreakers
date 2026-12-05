// Filtro común de estadísticas y exportar: municipio y rango de fechas.
import { titulo, useMisMunicipios } from './municipios'

export type Filtro = { cod: string; desde: string; hasta: string }

/** Parámetros de la API a partir del filtro; los campos vacíos no se envían. */
export const consultaDe = (f: Filtro): string => {
  const p = new URLSearchParams()
  if (f.cod) p.set('cod', f.cod)
  if (f.desde) p.set('desde', f.desde)
  if (f.hasta) p.set('hasta', f.hasta)
  const texto = p.toString()
  return texto ? `?${texto}` : ''
}

export default function FiltroZona({ filtro, alCambiar }: { filtro: Filtro; alCambiar: (f: Filtro) => void }) {
  const { municipios, restringido, cargando } = useMisMunicipios()
  // Admin ve los 1.122 municipios: escribe el código. Una entidad elige de su lista corta.
  return (
    <div className="filtros">
      <label>
        Municipio
        {restringido ? (
          <select value={filtro.cod} onChange={(e) => alCambiar({ ...filtro, cod: e.target.value })}>
            <option value="">Todos mis municipios</option>
            {municipios.map((m) => (
              <option key={m.cod_divipola} value={m.cod_divipola}>
                {titulo(m.nombre)} ({m.cod_divipola})
              </option>
            ))}
          </select>
        ) : (
          <input
            value={filtro.cod}
            onChange={(e) => alCambiar({ ...filtro, cod: e.target.value.replace(/\D/g, '').slice(0, 5) })}
            placeholder={cargando ? 'Cargando…' : 'Código DIVIPOLA de 5 dígitos, o vacío para todos'}
            inputMode="numeric"
          />
        )}
      </label>
      <label>
        Desde
        <input type="date" value={filtro.desde} onChange={(e) => alCambiar({ ...filtro, desde: e.target.value })} />
      </label>
      <label>
        Hasta
        <input type="date" value={filtro.hasta} onChange={(e) => alCambiar({ ...filtro, hasta: e.target.value })} />
      </label>
    </div>
  )
}

/** El código solo se envía completo (5 dígitos) o vacío. */
export const filtroListo = (f: Filtro): boolean => f.cod === '' || /^\d{5}$/.test(f.cod)
