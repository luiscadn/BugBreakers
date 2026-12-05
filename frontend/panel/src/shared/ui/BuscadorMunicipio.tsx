// Buscador de la barra: un botón con lupa que se abre; escribir el nombre de un municipio y elegirlo lleva a su serie.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { titulo, useMisMunicipios } from '../municipios'
import Icono from './Icono'

export default function BuscadorMunicipio() {
  const navegar = useNavigate()
  const { municipios, cargando } = useMisMunicipios()
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const campo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (abierto) campo.current?.focus()
  }, [abierto])

  const cerrar = () => {
    setAbierto(false)
    setTexto('')
  }
  const alCambiar = (valor: string) => {
    setTexto(valor)
    const cod = valor.match(/\((\d{5})\)$/)?.[1] // las opciones terminan en "(76001)"
    if (cod) {
      navegar(`/municipio/${cod}`)
      cerrar()
    }
  }

  if (!abierto) {
    return (
      <button type="button" className="barra-icono" onClick={() => setAbierto(true)} aria-label="Buscar municipio">
        <Icono nombre="buscar" />
      </button>
    )
  }
  return (
    <label className="buscador">
      <Icono nombre="buscar" />
      <span className="solo-lectores">Buscar municipio</span>
      <input
        ref={campo}
        type="search"
        list="barra-municipios"
        value={texto}
        onChange={(e) => alCambiar(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && cerrar()}
        onBlur={() => texto === '' && setAbierto(false)}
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
