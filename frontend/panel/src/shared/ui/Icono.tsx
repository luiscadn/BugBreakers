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
  chevron: 'm7 10 5 5 5-5',
  cerrar: 'm6 6 12 12M18 6 6 18',
  filtro: 'M4 6h16M7 12h10M10 18h4',
  alerta: 'M12 3 2.5 20h19L12 3Zm0 6v4m0 3h.01',
  termometro: 'M9 14.8V5a3 3 0 0 1 6 0v9.8a5 5 0 1 1-6 0ZM12 7v10',
  mosquito: 'M12 7c1.1 0 2 2.2 2 5s-.9 5-2 5-2-2.2-2-5 .9-5 2-5Zm-2 2L5 6m9 3 5-3m-9 8-5 4m9-4 5 4M8 11H3m13 0h5',
  rociador: 'M9 8h7l2 4v8H8v-9l1-3Zm2 0V5h5l2 2M5 7h2m-3 4H2m4 4H3',
  papelera: 'M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6m4-6v6',
  usuario: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1',
} as const

export type NombreIcono = keyof typeof TRAZOS

export default function Icono({ nombre }: { nombre: NombreIcono }) {
  return (
    <svg className="icono" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRAZOS[nombre]} />
    </svg>
  )
}
