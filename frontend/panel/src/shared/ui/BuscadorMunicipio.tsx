// Buscador de la barra: escribir el nombre de un municipio y elegirlo lleva a su serie.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { titulo, useMisMunicipios } from '../municipios'
import Icono from './Icono'

export default function BuscadorMunicipio() {
  const navegar = useNavigate()
  const { municipios, cargando } = useMisMunicipios()
  const [texto, setTexto] = useState('')

  const alCambiar = (valor: string) => {
    setTexto(valor)
    const cod = valor.match(/\((\d{5})\)$/)?.[1] // las opciones terminan en "(76001)"
    if (cod) {
      navegar(`/municipio/${cod}`)
      setTexto('')
    }
  }

  return (
    <label className="buscador">
      <Icono nombre="buscar" />
      <span className="solo-lectores">Buscar municipio</span>
      <input
        type="search"
        list="barra-municipios"
        value={texto}
        onChange={(e) => alCambiar(e.target.value)}
        placeholder={cargando ? 'Cargando…' : 'Buscar municipio…'}
      />
      <datalist id="barra-municipios">
        {municipios.map((m) => (
          <option key={m.cod_divipola} value={`${titulo(m.nombre)} · ${titulo(m.departamento)} (${m.cod_divipola})`} />
        ))}
      </datalist>
    </label>
  )
}
