import RiskRings, { CLARO } from './RiskRings'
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

/** Nivel sobre el bloque de marca: palabra grande en el color claro del nivel, con su símbolo (el color nunca va solo). */
export function NivelOscuro({ nivel, grande = false, color }: { nivel: NivelAnillos; grande?: boolean; color?: string }) {
  const i = infoNivel(nivel)
  return (
    <span className={`inline-flex min-w-0 items-center gap-2 font-display font-extrabold tracking-[-0.02em] ${grande ? 'text-[34px] leading-[38px]' : 'text-[28px] leading-8'}`}
      style={{ color: color ?? CLARO[nivel] }}>
      <span aria-hidden="true" className="shrink-0 text-[0.6em]">{i.simbolo}</span><span className={`min-w-0 ${i.etiqueta.length > 12 ? '' : 'whitespace-nowrap'}`}>{i.etiqueta}</span>
    </span>
  )
}

/** Anillos directamente sobre el fondo oscuro, con un halo suave del color del nivel. */
export function AnillosOscuro({ nivel, tamano = 'md', animar = false, color }: { nivel: NivelAnillos; tamano?: TamanoAnillos; animar?: boolean; color?: string }) {
  return (
    <span className="relative flex shrink-0 items-center justify-center">
      <span aria-hidden="true" className="absolute inset-[18%] rounded-full blur-xl" style={{ background: color ?? CLARO[nivel], opacity: 0.22 }} />
      <RiskRings nivel={nivel} tamano={tamano} animar={animar} oscuro color={color} className="relative" />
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

/**
 * Escala de tres niveles sobre fondo oscuro, con el actual resaltado. Reemplaza al antiguo "X de 10":
 * la probabilidad del modelo no es una frecuencia, así que solo se muestra el nivel. Decorativa: el texto va al lado.
 */
export function EscalaNivel({ nivel }: { nivel: NivelAnillos }) {
  const niveles = [['bajo', 'Bajo'], ['medio', 'Moderado'], ['alto', 'Alto']] as const
  return (
    <div aria-hidden="true" className="grid grid-cols-3 gap-1.5">
      {niveles.map(([n, t]) => {
        const actual = n === nivel
        return (
          <div key={n} className="space-y-1.5 text-center">
            <span className="block h-2.5 rounded-full" style={{ background: actual ? CLARO[n] : 'rgba(248,245,235,0.16)' }} />
            <span className={`block text-aux ${actual ? 'font-bold text-marfil' : 'text-marfil/50'}`}>{t}</span>
          </div>
        )
      })}
    </div>
  )
}
