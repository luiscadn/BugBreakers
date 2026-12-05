// Contraste WCAG 2.x de las parejas texto/fondo de "Dengue en Claro". Uso: node scripts/contraste.mjs
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
const lum = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
// Mezcla alfa de `fg` sobre `bg`.
const mezcla = (fg, bg, a) => '#' + hex(fg).map((c, i) => Math.round(c * a + hex(bg)[i] * (1 - a)).toString(16).padStart(2, '0')).join('')

const TURQ_TEXTO = '#226F6C', P = '#103E43', MARFIL = '#F8F5EB', BLANCO = '#FFFFFF', AGUA = '#D3E8E4', BROTE = '#BDE78D', TURQ = '#287C79'
const SUAVE = '#4A6A6B'
const pares = [
  ['Petróleo sobre marfil', P, MARFIL],
  ['Petróleo sobre blanco', P, BLANCO],
  ['Petróleo sobre agua', P, AGUA],
  ['Petróleo sobre brote (botón)', P, BROTE],
  ['Petróleo 72 % sobre marfil (calculado)', mezcla(P, MARFIL, 0.72), MARFIL],
  ['Petróleo suave #517172 sobre marfil', SUAVE, MARFIL],
  ['Petróleo suave #517172 sobre blanco', SUAVE, BLANCO],
  ['Petróleo suave #517172 sobre agua', SUAVE, AGUA],
  ['Turquesa (bordes) sobre marfil', TURQ, MARFIL],
  ['Turquesa (bordes) sobre blanco', TURQ, BLANCO],
  ['Turquesa texto sobre agua', TURQ_TEXTO, AGUA],
  ['Turquesa texto sobre marfil', TURQ_TEXTO, MARFIL],
  ['Riesgo bajo sobre su fondo', '#245B40', '#E0F0E4'],
  ['Riesgo moderado sobre su fondo', '#765008', '#FFF0C2'],
  ['Riesgo alto sobre su fondo', '#9B381E', '#FCE4D8'],
  ['Urgencia sobre su fondo', '#A61B29', '#FDE8EB'],
  ['Sin datos sobre su fondo', '#435457', '#E8EDED'],
  ['Riesgo bajo sobre marfil', '#245B40', MARFIL],
  ['Riesgo moderado sobre marfil', '#765008', MARFIL],
  ['Riesgo alto sobre marfil', '#9B381E', MARFIL],
  ['Urgencia sobre marfil', '#A61B29', MARFIL],
  ['Botón urgente: blanco sobre urgencia', BLANCO, '#A61B29'],
  ['Botón urgente (pulsado): blanco sobre urgencia oscuro', BLANCO, '#8F1723'],
]
const salida = pares.map(([n, f, b]) => ({ n, f, b, r: ratio(f, b) }))
for (const { n, f, b, r } of salida) console.log(`${r.toFixed(2).padStart(6)}:1  ${r >= 4.5 ? 'OK ' : 'FALLA'}  ${n}  (${f} / ${b})`)
if (salida.some((s) => s.r < 4.5)) process.exitCode = 1
