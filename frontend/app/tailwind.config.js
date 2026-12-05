/** @type {import('tailwindcss').Config} */
// Sistema de diseño "Dengue en Claro" (ver DESIGN.md). Tres niveles de tokens:
//  1) primitivos de marca, 2) semánticos de estado, 3) de componente (clases en src/index.css).
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 1) Primitivos de marca
        petroleo: { DEFAULT: '#103E43', suave: '#4A6A6B' }, // suave: texto secundario, ≥4.6:1 sobre marfil, blanco y agua
        brote: { DEFAULT: '#BDE78D', oscuro: '#AED482' },
        marfil: '#F8F5EB',
        turquesa: { DEFAULT: '#287C79', texto: '#226F6C' }, // texto: ≥4.6:1 también sobre agua
        arcilla: '#F1C29B', // solo acento gráfico, nunca texto
        agua: '#D3E8E4',
        blanco: '#FFFFFF',
        // 2) Semánticos: DEFAULT = texto e icono, fondo = superficie
        'riesgo-bajo': { DEFAULT: '#245B40', fondo: '#E0F0E4' },
        'riesgo-moderado': { DEFAULT: '#765008', fondo: '#FFF0C2' },
        'riesgo-alto': { DEFAULT: '#9B381E', fondo: '#FCE4D8' },
        urgencia: { DEFAULT: '#A61B29', fondo: '#FDE8EB', oscuro: '#8F1723' },
        'sin-datos': { DEFAULT: '#435457', fondo: '#E8EDED' },
      },
      fontFamily: {
        display: ['Manrope', 'system-ui', 'sans-serif'],
        sans: ['"Atkinson Hyperlegible"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        display: ['36px', { lineHeight: '42px', letterSpacing: '-0.02em', fontWeight: '800' }],
        h1: ['28px', { lineHeight: '34px', letterSpacing: '-0.015em', fontWeight: '800' }],
        h2: ['24px', { lineHeight: '30px', letterSpacing: '-0.01em', fontWeight: '700' }],
        h3: ['20px', { lineHeight: '26px', fontWeight: '700' }],
        body: ['18px', { lineHeight: '27px' }],
        label: ['16px', { lineHeight: '24px', fontWeight: '700' }],
        aux: ['14px', { lineHeight: '20px' }],
        // Nada por debajo de 14 px: se sube la escala heredada.
        xs: ['14px', { lineHeight: '20px' }],
      },
      borderRadius: { control: '8px', contenedor: '16px', pill: '999px' },
      spacing: { tactil: '48px' },
      minHeight: { tactil: '48px' },
      minWidth: { tactil: '48px' },
      boxShadow: {
        flota: '0 -1px 0 #103E4314, 0 8px 24px -12px #103E432E',
        tarjeta: '0 1px 2px #103E430F, 0 10px 28px -14px #103E4340',
        marca: '0 18px 40px -20px #103E43B3',
      },
      transitionTimingFunction: { claro: 'cubic-bezier(.2,.8,.2,1)' },
      transitionDuration: { claro: '160ms' },
    },
  },
  plugins: [],
}
