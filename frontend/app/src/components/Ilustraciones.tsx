/**
 * Ilustraciones geométricas de Arca para el cuestionario visual (reconocer antes que leer).
 * Paleta de marca: petróleo, turquesa, agua, brote, arcilla. Todas en viewBox 120 × 100 y decorativas
 * (el nombre del objeto va siempre escrito debajo y se puede escuchar).
 */
const P = '#103E43'
const T = '#287C79'
const A = '#D3E8E4'
const B = '#BDE78D'
const R = '#C47A55' // terracota (materas)
const S = '#E3EEEB' // sombra

const PIEL = '#F1C29B'
const ROJO = '#C8412F'

/** Cara base de los pictogramas de síntomas: piel, pelo petróleo y ojos. */
const Cara = ({ ojos = 'abiertos', boca = 'neutra' }: { ojos?: 'abiertos' | 'cerrados' | 'dolor'; boca?: 'neutra' | 'triste' | 'abierta' }) => (
  <g>
    <circle cx="60" cy="50" r="27" fill={PIEL} />
    <path d="M33 46c0-18 12-27 27-27s27 9 27 27c-6-8-16-12-27-12s-21 4-27 12z" fill={P} />
    {ojos === 'abiertos' && <><circle cx="50" cy="52" r="3" fill={P} /><circle cx="70" cy="52" r="3" fill={P} /></>}
    {ojos === 'cerrados' && <><path d="M46 53q4 3 8 0M66 53q4 3 8 0" stroke={P} strokeWidth="2.5" fill="none" strokeLinecap="round" /></>}
    {ojos === 'dolor' && <><path d="M46 50l7 3-7 3M74 50l-7 3 7 3" stroke={P} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>}
    {boca === 'neutra' && <path d="M54 65h12" stroke={P} strokeWidth="2.5" strokeLinecap="round" />}
    {boca === 'triste' && <path d="M53 67q7-5 14 0" stroke={P} strokeWidth="2.5" fill="none" strokeLinecap="round" />}
    {boca === 'abierta' && <ellipse cx="60" cy="66" rx="5" ry="4" fill={P} />}
  </g>
)
const Dolor = ({ x, y, r = 10 }: { x: number; y: number; r?: number }) => (
  <g stroke={ROJO} strokeWidth="3" strokeLinecap="round">
    {[0, 60, 120, 180, 240, 300].map((a) => {
      const rad = (a * Math.PI) / 180
      return <path key={a} d={`M${x + Math.cos(rad) * r * 0.45} ${y + Math.sin(rad) * r * 0.45}L${x + Math.cos(rad) * r} ${y + Math.sin(rad) * r}`} />
    })}
  </g>
)

const Sombra = ({ cx = 60, ry = 5, rx = 34 }: { cx?: number; ry?: number; rx?: number }) => <ellipse cx={cx} cy="90" rx={rx} ry={ry} fill={S} />

const DIBUJOS = {
  tanque: (
    <>
      <Sombra />
      <rect x="32" y="22" width="56" height="64" rx="10" fill={T} />
      <ellipse cx="60" cy="22" rx="28" ry="8" fill={P} />
      <ellipse cx="60" cy="86" rx="28" ry="6" fill={P} />
      <rect x="32" y="42" width="56" height="5" fill={P} opacity=".55" />
      <rect x="32" y="62" width="56" height="5" fill={P} opacity=".55" />
      <ellipse cx="60" cy="21" rx="20" ry="4.5" fill={A} />
    </>
  ),
  llanta: (
    <>
      <Sombra rx={40} />
      <ellipse cx="60" cy="64" rx="42" ry="22" fill={P} />
      <rect x="18" y="48" width="84" height="16" fill={P} />
      <ellipse cx="60" cy="48" rx="42" ry="22" fill="#4A6A6B" />
      <ellipse cx="60" cy="48" rx="22" ry="11" fill={P} />
      <ellipse cx="60" cy="50" rx="17" ry="7" fill={A} />
    </>
  ),
  recipientes: (
    <>
      <Sombra rx={44} />
      {/* balde */}
      <path d="M22 40h40l-5 46H27z" fill={B} />
      <ellipse cx="42" cy="40" rx="20" ry="6" fill={T} />
      <ellipse cx="42" cy="40" rx="15" ry="3.5" fill={A} />
      <path d="M23 42c0-22 38-22 38 0" fill="none" stroke={P} strokeWidth="3" />
      {/* matera con planta */}
      <path d="M70 60h32l-5 26H75z" fill={R} />
      <rect x="67" y="56" width="38" height="7" rx="2" fill="#A8603F" />
      <path d="M86 56V36" stroke={P} strokeWidth="3" strokeLinecap="round" />
      <path d="M86 42c-10-2-14-10-12-16 8 0 13 6 12 16z" fill={T} />
      <path d="M86 38c8-4 15-1 16 5-6 3-13 1-16-5z" fill={T} />
    </>
  ),
  basura: (
    <>
      <Sombra rx={40} />
      <path d="M30 86c-8 0-10-10-6-22 4-14 12-22 20-24l6-8 6 8c8 2 14 10 16 22 2 14-2 24-10 24z" fill={P} />
      <path d="M44 32l6 6 6-6" fill="none" stroke={B} strokeWidth="3" strokeLinecap="round" />
      <path d="M70 86c-6 0-8-8-5-17 3-10 9-15 15-16l4-6 4 6c6 1 10 7 11 16 1 10-2 17-8 17z" fill="#4A6A6B" />
      <path d="M38 60c6 4 14 4 20 0" stroke="#4A6A6B" strokeWidth="2" fill="none" />
      <rect x="88" y="78" width="16" height="8" rx="2" fill={R} transform="rotate(-12 96 82)" />
    </>
  ),
  maleza: (
    <>
      <Sombra rx={46} />
      <ellipse cx="60" cy="86" rx="44" ry="5" fill={B} opacity=".7" />
      {[18, 30, 44, 58, 72, 86, 100].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 88C${x - 4} 66 ${x - 10} 52 ${x - 14} ${40 + (i % 3) * 6}`} stroke={i % 2 ? T : P} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d={`M${x} 88C${x + 3} 64 ${x + 8} 48 ${x + 12} ${34 + (i % 2) * 8}`} stroke={i % 2 ? P : T} strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <ellipse cx="60" cy="84" rx="10" ry="3" fill={A} />
    </>
  ),
  cortes: (
    <>
      <Sombra rx={30} />
      <rect x="22" y="26" width="16" height="24" rx="3" fill="#4A6A6B" />
      <path d="M38 32h34a14 14 0 0114 14v6H74v-4a4 4 0 00-4-4H38z" fill={T} />
      <rect x="46" y="20" width="16" height="6" rx="2" fill={P} />
      <rect x="52" y="24" width="4" height="10" fill={P} />
      <rect x="72" y="52" width="16" height="5" rx="1.5" fill={P} />
      <path d="M80 64c0 0-6 8-6 12a6 6 0 0012 0c0-4-6-12-6-12z" fill="none" stroke={T} strokeWidth="2.5" strokeDasharray="3 3" />
      <path d="M66 62l28 26" stroke="#A61B29" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  ciudad: (
    <>
      <Sombra rx={48} />
      <rect x="16" y="44" width="24" height="44" rx="2" fill={T} />
      <rect x="44" y="18" width="30" height="70" rx="2" fill={P} />
      <rect x="78" y="36" width="26" height="52" rx="2" fill="#4A6A6B" />
      {[0, 1, 2, 3, 4].map((r) => [0, 1].map((c) => (
        <rect key={`${r}${c}`} x={50 + c * 11} y={26 + r * 12} width="7" height="7" rx="1" fill={B} opacity={(r + c) % 3 ? 1 : 0.45} />
      )))}
      {[0, 1, 2].map((r) => <rect key={r} x="22" y={52 + r * 11} width="12" height="5" rx="1" fill={A} />)}
      {[0, 1, 2].map((r) => <rect key={r} x="84" y={44 + r * 12} width="14" height="6" rx="1" fill={A} />)}
    </>
  ),
  campo: (
    <>
      <Sombra rx={50} />
      <path d="M8 88c14-26 34-34 52-34s38 8 52 34z" fill={B} />
      <path d="M40 88c8-14 20-20 34-20s22 6 30 20z" fill={T} opacity=".8" />
      <circle cx="92" cy="26" r="10" fill="#F1C29B" />
      <path d="M26 56h20v-14l-10-8-10 8z" fill={R} />
      <rect x="32" y="46" width="7" height="10" fill={P} />
      <path d="M22 42l14-12 14 12" fill="none" stroke={P} strokeWidth="3" strokeLinejoin="round" />
      <path d="M70 56V40" stroke={P} strokeWidth="3" />
      <circle cx="70" cy="36" r="9" fill={T} />
    </>
  ),
  // ---- Síntomas ----
  fiebre: (
    <>
      <Sombra rx={36} />
      <Cara ojos="cerrados" boca="triste" />
      <path d="M84 30c0 0-4 5-4 8a4 4 0 008 0c0-3-4-8-4-8z" fill={A} />
      <path d="M36 34c0 0-3 4-3 6a3 3 0 006 0c0-2-3-6-3-6z" fill={A} />
      <rect x="62" y="60" width="34" height="7" rx="3.5" fill="#fff" transform="rotate(-20 62 63)" />
      <circle cx="96" cy="52" r="6" fill={ROJO} />
      <rect x="66" y="61" width="24" height="3" rx="1.5" fill={ROJO} transform="rotate(-20 66 62)" />
    </>
  ),
  cefalea: (
    <>
      <Sombra rx={34} />
      <Cara ojos="dolor" boca="triste" />
      <path d="M22 26l8 6-5 2 8 7M98 26l-8 6 5 2-8 7M60 6v8" stroke={ROJO} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  dolrretroo: (
    <>
      <Sombra rx={34} />
      <Cara ojos="cerrados" boca="neutra" />
      <circle cx="50" cy="53" r="8" fill="none" stroke={ROJO} strokeWidth="2.5" />
      <circle cx="70" cy="53" r="8" fill="none" stroke={ROJO} strokeWidth="2.5" />
      <path d="M38 47l-6-3M38 59l-6 3M82 47l6-3M82 59l6 3" stroke={ROJO} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  malgias: (
    <>
      <Sombra rx={40} />
      <path d="M26 84V62c0-10 8-16 18-16h8c6 0 10-4 12-10l6-14" stroke={PIEL} strokeWidth="18" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="44" cy="56" rx="13" ry="10" fill="#E9AE82" />
      <Dolor x={44} y={56} r={22} />
      <path d="M86 84V56" stroke={PIEL} strokeWidth="16" strokeLinecap="round" />
      <Dolor x={86} y={66} r={16} />
    </>
  ),
  artralgia: (
    <>
      <Sombra rx={36} />
      <path d="M44 14l12 40-6 32" stroke={PIEL} strokeWidth="18" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="56" cy="54" r="11" fill="#E9AE82" />
      <Dolor x={56} y={54} r={24} />
      <path d="M86 20l-6 22 8 10" stroke={PIEL} strokeWidth="12" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="80" cy="42" r="6" fill="#E9AE82" />
      <Dolor x={80} y={42} r={14} />
    </>
  ),
  erupcionr: (
    <>
      <Sombra rx={44} />
      <rect x="14" y="34" width="92" height="38" rx="19" fill={PIEL} />
      {[[30, 46], [42, 58], [54, 44], [64, 56], [76, 46], [88, 58], [36, 62], [72, 64], [94, 46], [48, 52], [82, 52]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="3.2" fill={ROJO} />
      ))}
    </>
  ),
  diarrea: (
    <>
      <Sombra rx={38} />
      <rect x="30" y="40" width="40" height="46" rx="6" fill="#fff" stroke={P} strokeWidth="3" />
      <ellipse cx="50" cy="40" rx="20" ry="8" fill="#fff" stroke={P} strokeWidth="3" />
      <ellipse cx="50" cy="40" rx="8" ry="3" fill={P} />
      <path d="M70 52h12a8 8 0 018 8v26" stroke={P} strokeWidth="3" fill="none" />
      <path d="M78 26q8 6 0 12q-8 6 0 12" stroke={T} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M94 22q8 6 0 12q-8 6 0 12" stroke={T} strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </>
  ),
  // ---- Signos de alarma ----
  dolor_abdominal_intenso: (
    <>
      <Sombra rx={34} />
      <path d="M36 88V44c0-12 10-20 24-20s24 8 24 20v44z" fill={PIEL} />
      <path d="M36 50h48" stroke={T} strokeWidth="10" />
      <circle cx="60" cy="68" r="6" fill={ROJO} />
      <Dolor x={60} y={68} r={20} />
      <path d="M30 70c-6 0-10-4-10-10M90 70c6 0 10-4 10-10" stroke={PIEL} strokeWidth="9" fill="none" strokeLinecap="round" />
    </>
  ),
  vomito_persistente: (
    <>
      <Sombra rx={38} />
      <Cara ojos="cerrados" boca="abierta" />
      <path d="M60 72c-4 8-2 14 2 18M66 72c4 6 8 10 14 12" stroke={B} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M94 24v14M101 31H87" stroke={ROJO} strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  sangrado: (
    <>
      <Sombra rx={34} />
      <Cara ojos="abiertos" boca="neutra" />
      <path d="M60 58c0 0-5 7-5 10a5 5 0 0010 0c0-3-5-10-5-10z" fill={ROJO} />
      <path d="M92 52c0 0-7 10-7 14a7 7 0 0014 0c0-4-7-14-7-14z" fill={ROJO} />
      <path d="M18 60c0 0-5 7-5 10a5 5 0 0010 0c0-3-5-10-5-10z" fill={ROJO} />
    </>
  ),
  somnolencia: (
    <>
      <Sombra rx={34} />
      <Cara ojos="cerrados" boca="neutra" />
      <text x="86" y="30" fontFamily="Manrope, system-ui" fontWeight="800" fontSize="16" fill={T}>Z</text>
      <text x="96" y="18" fontFamily="Manrope, system-ui" fontWeight="800" fontSize="12" fill={T}>z</text>
      <text x="76" y="40" fontFamily="Manrope, system-ui" fontWeight="800" fontSize="10" fill={T}>z</text>
    </>
  ),
  mareo_al_pararse: (
    <>
      <Sombra rx={34} />
      <Cara ojos="dolor" boca="triste" />
      <path d="M60 12c10 0 14 8 8 12s-14 0-10-6 14-4 14 4" stroke={T} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M22 34c-6 4-6 12 0 16M98 34c6 4 6 12 0 16" stroke={T} strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  dificultad_respirar: (
    <>
      <Sombra rx={36} />
      <path d="M60 18v28" stroke={P} strokeWidth="5" strokeLinecap="round" />
      <path d="M56 44c-14-4-26 6-28 22-2 14 4 22 14 20 8-2 12-10 12-22z" fill="#E49A93" />
      <path d="M64 44c14-4 26 6 28 22 2 14-4 22-14 20-8-2-12-10-12-22z" fill="#E49A93" />
      <path d="M60 44c-4 2-6 6-6 10M60 44c4 2 6 6 6 10" stroke={P} strokeWidth="3" fill="none" />
      <path d="M14 30h14M92 30h14M18 22l8 4M102 22l-8 4" stroke={ROJO} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
} as const

export type NombreIlustracion = keyof typeof DIBUJOS

export function Ilustracion({ nombre, className = '' }: { nombre: NombreIlustracion; className?: string }) {
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true" focusable="false" className={className}>
      {DIBUJOS[nombre]}
    </svg>
  )
}
