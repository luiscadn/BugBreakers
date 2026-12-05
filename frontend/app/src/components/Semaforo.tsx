import type { NivelRiesgo } from '../services'
import RiskRings from './RiskRings'
import { infoNivel } from './riesgo'

export const etiquetaNivel = (n: NivelRiesgo) => infoNivel(n).etiqueta

/** Nivel de riesgo: anillos + palabra + símbolo (el color nunca va solo). */
export default function Semaforo({ nivel, animar = false }: { nivel: NivelRiesgo; animar?: boolean }) {
  const e = infoNivel(nivel)
  return (
    <div role="status" aria-live="polite" className={`flex items-center gap-4 rounded-contenedor p-4 ${e.claseFondo} ${e.claseTexto}`}>
      <RiskRings nivel={nivel} tamano="md" animar={animar} />
      <p className="font-display text-h2">
        <span aria-hidden="true" className="mr-2">{e.simbolo}</span>
        {e.etiqueta}
      </p>
    </div>
  )
}
