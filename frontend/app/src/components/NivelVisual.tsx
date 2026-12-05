import RiskRings from './RiskRings'
import { infoNivel, type NivelAnillos, type TamanoAnillos } from './riesgo'

/** Etiqueta de nivel sobre fondo oscuro: superficie clara del nivel + texto del nivel + símbolo (AA). */
export function ChipNivel({ nivel, grande = false }: { nivel: NivelAnillos; grande?: boolean }) {
  const i = infoNivel(nivel)
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-pill font-display font-extrabold ${i.claseFondo} ${i.claseTexto} ${grande ? 'px-4 py-1.5 text-h2' : 'px-3 py-1 text-h3'}`}>
      <span aria-hidden="true" className={grande ? 'text-h3' : 'text-label'}>{i.simbolo}</span>{i.etiqueta}
    </span>
  )
}

/** Anillos dentro de un disco marfil, para que se lean sobre el bloque de marca. */
export function Medalla({ nivel, tamano = 'md', animar = false }: { nivel: NivelAnillos; tamano?: TamanoAnillos; animar?: boolean }) {
  return (
    <span className={`medalla ${tamano === 'lg' ? 'p-3' : 'p-1.5'}`}>
      <RiskRings nivel={nivel} tamano={tamano} animar={animar} />
    </span>
  )
}

/** Color de relleno por nivel (paleta cartográfica de DESIGN.md: se lee sobre petróleo). */
const RELLENO: Record<NivelAnillos, string> = { bajo: '#A8D5BA', medio: '#F4D35E', alto: '#E8795C', sin_datos: '#D5DBDE' }

/**
 * Gráfico de 10 puntos ("de cada 10 semanas parecidas"): la forma recomendada de comunicar
 * una frecuencia a público general. Decorativo: el texto con la cifra va siempre al lado.
 */
export function PuntosFrecuencia({ llenos, nivel }: { llenos: number; nivel: NivelAnillos }) {
  const n = Math.max(0, Math.min(10, Math.round(llenos)))
  return (
    <div aria-hidden="true" className="grid grid-cols-10 gap-1.5">
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="sube-suave aspect-square rounded-full"
          style={{ background: i < n ? RELLENO[nivel] : 'rgba(248,245,235,0.16)', animationDelay: `${300 + i * 45}ms` }} />
      ))}
    </div>
  )
}
