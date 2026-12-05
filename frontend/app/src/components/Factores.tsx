import { Icono, type NombreIcono } from './Iconos'

/** Icono por factor (las variables de `factores` de la lógica y del paquete). */
const ICONO: Record<string, NombreIcono> = {
  lluvia: 'gota',
  lluvia_2s: 'gota',
  calor: 'sol',
  temp_2s: 'sol',
  antecedentes: 'historial',
  casos_cerca: 'personas',
  agua_almacenada: 'gota',
  cortes_agua: 'gota',
  llantas: 'llanta',
  basura: 'basura',
  recipientes: 'recipiente',
  vegetacion: 'hoja',
}

/** "Por qué": hasta 3 factores, cada uno con su icono. Son asociaciones, no causas. */
export default function Factores({ factores, compacto = false }: { factores: { variable: string; texto: string }[]; compacto?: boolean }) {
  if (factores.length === 0) return null
  return (
    <ul className={compacto ? 'space-y-2' : 'space-y-3'}>
      {factores.slice(0, 3).map((f) => (
        <li key={f.variable} className="flex items-center gap-3">
          <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-blanco/80 text-petroleo ${compacto ? 'h-8 w-8' : 'h-10 w-10'}`}>
            <Icono nombre={ICONO[f.variable] ?? 'info'} className={compacto ? 'h-4 w-4' : 'h-5 w-5'} />
          </span>
          <span className={compacto ? 'text-aux' : ''}>{f.texto}</span>
        </li>
      ))}
    </ul>
  )
}
