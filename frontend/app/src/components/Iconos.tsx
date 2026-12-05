// Set lineal propio: trazo 1.75, rejilla de 24 px, puntas redondeadas, color = currentColor.
const P: Record<string, string> = {
  inicio: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6',
  zona: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 7.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
  sintomas: 'M3 12h4l2.5-6 4 12 2.5-6H21',
  centros: 'M6 3h12a3 3 0 013 3v12a3 3 0 01-3 3H6a3 3 0 01-3-3V6a3 3 0 013-3zM12 8v8M8 12h8',
  reportar: 'M5 22V4M5 4h13l-2.5 4L18 12H5',
  telefono: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  mapa: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  datos: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  atras: 'M15 18l-6-6 6-6',
  chevron: 'M9 6l6 6-6 6',
  check: 'M5 13l4 4L19 7',
  alerta: 'M12 3l10 18H2L12 3zM12 10v5M12 18v.01',
  ruta: 'M5 15a2 2 0 100 4 2 2 0 000-4zM19 5a2 2 0 100 4 2 2 0 000-4zM7 17h6.5a3 3 0 000-6h-3a3 3 0 010-6H17',
  nube: 'M7 18a4 4 0 01-.6-7.95A6 6 0 0117.7 9.3 3.7 3.7 0 0117.5 18H7zM4 4l16 16',
  enviar: 'M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z',
  basura: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  ubicacion: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3',
  buscar: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5v.01',
  gota: 'M12 3s6 6.5 6 11a6 6 0 11-12 0c0-4.5 6-11 6-11z',
  personas: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16 4.3a3.5 3.5 0 010 6.4M18 14a6.5 6.5 0 013.5 6',
  menos: 'M5 12h14',
  mas: 'M12 5v14M5 12h14',
  ciudad: 'M3 21h18M5 21V8l5-3v16M10 21V3l9 4v14M13 9h3M13 12h3M13 15h3M7 11h1M7 14h1',
  campo: 'M3 20h18M5 20c0-4 3-7 7-7s7 3 7 7M12 13V8M12 8c-2 0-3.5-1.5-3.5-3.5C10.5 4.5 12 6 12 8zM12 8c2 0 3.5-1.5 3.5-3.5C13.5 4.5 12 6 12 8z',
  grifo: 'M4 9h9a3 3 0 013 3v2M4 6v6M10 9V6h3M7 6h6M16 18v.01M16 21v.01',
  lluvia: 'M7 15a4 4 0 01-.6-7.95A6 6 0 0117.7 6.3 3.7 3.7 0 0117.5 15H7zM8 18l-1 2M12 18l-1 2M16 18l-1 2',
  termometro: 'M14 14.8V5a2 2 0 10-4 0v9.8a4 4 0 104 0zM12 9v7',
  si: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12.5l2.5 2.5L16 9.5',
  no: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9 9l6 6M15 9l-6 6',
  duda: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2M12 17v.01',
  microfono: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
  bocina: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11',
  detener: 'M7 7h10v10H7z',
  sol: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  historial: 'M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.7L3 8M3 3v5h5M12 7v5l3 2',
  llanta: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21',
  recipiente: 'M5 10h14l-1.8 10H6.8zM4 10h16M7 10c0-4.5 10-4.5 10 0M9 14h6',
  hoja: 'M5 19c0-8 5-14 15-15-1 10-7 15-15 15zM5 19l7-7',
  telefonoUrg: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  escudo: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3zM9 12l2 2 4-4',
  prueba: 'M9 3h6M10 3v6L5 18a2 2 0 001.8 3h10.4a2 2 0 001.8-3l-5-9V3M7.5 14h9',
  fumigar:'M7 10h7v11H7zM8.5 10V6.5h4V10M12.5 8H17M19.5 6.5v.01M19.5 9.5v.01M19.5 12.5v.01',
}

export type NombreIcono = keyof typeof P

export function Icono({ nombre, className = 'h-6 w-6' }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round"
      strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d={P[nombre]} />
    </svg>
  )
}
