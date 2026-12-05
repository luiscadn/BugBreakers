import type { NivelRiesgo } from '../services'

/** Nivel visual: los del modelo más "sin datos suficientes". */
export type NivelAnillos = NivelRiesgo | 'sin_datos'

export interface InfoNivel {
  /** Lo que se escribe en pantalla. El nivel `medio` del modelo se muestra como "moderado". */
  etiqueta: string
  simbolo: '●' | '▲' | '■' | '?'
  /** Anillos encendidos de 3 (0 = punteados). */
  anillos: 0 | 1 | 2 | 3
  /** Colores de DESIGN.md (texto/icono y fondo). */
  texto: string
  fondo: string
  /** Clases Tailwind equivalentes. */
  claseTexto: string
  claseFondo: string
  /** Texto para lector de pantalla. */
  aria: string
}

const NIVELES: Record<NivelAnillos, InfoNivel> = {
  bajo: {
    etiqueta: 'Riesgo bajo', simbolo: '●', anillos: 1, texto: '#245B40', fondo: '#E0F0E4',
    claseTexto: 'text-riesgo-bajo', claseFondo: 'bg-riesgo-bajo-fondo', aria: 'Riesgo bajo: 1 de 3 anillos',
  },
  medio: {
    etiqueta: 'Riesgo moderado', simbolo: '▲', anillos: 2, texto: '#765008', fondo: '#FFF0C2',
    claseTexto: 'text-riesgo-moderado', claseFondo: 'bg-riesgo-moderado-fondo', aria: 'Riesgo moderado: 2 de 3 anillos',
  },
  alto: {
    etiqueta: 'Riesgo alto', simbolo: '■', anillos: 3, texto: '#9B381E', fondo: '#FCE4D8',
    claseTexto: 'text-riesgo-alto', claseFondo: 'bg-riesgo-alto-fondo', aria: 'Riesgo alto: 3 de 3 anillos',
  },
  sin_datos: {
    etiqueta: 'Sin datos suficientes', simbolo: '?', anillos: 0, texto: '#435457', fondo: '#E8EDED',
    claseTexto: 'text-sin-datos', claseFondo: 'bg-sin-datos-fondo', aria: 'Sin datos suficientes: anillos punteados',
  },
}

export const infoNivel = (n: NivelAnillos): InfoNivel => NIVELES[n]

export type TamanoAnillos = 'sm' | 'md' | 'lg'
export const PX_ANILLOS: Record<TamanoAnillos, number> = { sm: 40, md: 88, lg: 160 }
