// Íconos de línea del panel, en un solo lugar. Son decorativos: el texto del control dice lo que hace.
const TRAZOS = {
  buscar: 'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.3-4.3',
  descargar: 'M12 4v11m0 0-4-4m4 4 4-4M5 19h14',
  salir: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4m4 4H4',
  mapa: 'M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13.5m6-11V20',
  pulso: 'M3 12h4l2.5-6 4 12 2.5-6H21',
  documento: 'M7 3h7l5 5v13H7V3Zm7 0v5h5M10 13h6M10 17h6',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  flecha: 'M5 12h14m0 0-5-5m5 5-5 5',
  reloj: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Zm0-13.5V12l3 2',
  personas: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm10 9v-1.5a3.5 3.5 0 0 0-2.6-3.4M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
} as const

export type NombreIcono = keyof typeof TRAZOS

export default function Icono({ nombre }: { nombre: NombreIcono }) {
  return (
    <svg className="icono" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRAZOS[nombre]} />
    </svg>
  )
}
