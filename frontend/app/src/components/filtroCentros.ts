/**
 * Centros útiles para el dengue: donde se puede consultar, hacer la prueba o ir a urgencias.
 * El REPS (MinSalud) trae todo prestador habilitado (odontología, ópticas, estética, oncología, laboratorios,
 * salud laboral…) y OpenStreetMap repite algunos puestos de salud. Este filtro se aplica en la app, así que
 * funciona aunque el paquete guardado en el teléfono sea anterior. Nunca quita un centro con urgencias.
 * Revisado contra todas las sedes IPS del REPS de Tuluá, Cali y Bucaramanga (data/raw/reps_sedes.csv).
 */
export interface CentroFiltrable {
  id: string
  nombre: string
  tipo?: string | null
  tiene_urgencias?: boolean | null
  lat?: number | null
  lon?: number | null
  telefono?: string | null
}

const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const re = (partes: string[]) => new RegExp(partes.join('|'))

/** Especialidades que nunca atienden dengue, aunque el nombre diga "hospital" o "clínica" (salvo con urgencias). */
const NUNCA = re([
  'psiquiatr', 'salud mental', 'cancer', 'oncolog', '\\bonco', 'vihonco', 'ocular', 'oftalmo', 'optometr', 'optic',
  'odont', 'ortodon', 'dental', 'dentist', 'dentix', 'denti(magen|haus|salud)', 'unident', 'endodon', 'periodon', 'maxilofacial',
  'estetic', 'belleza', 'cirugia plastica', 'dermatolog', 'materno.fetal', 'fertilidad', 'reproduc',
  // variantes vistas en el REPS real
  'denta\\b', 'denth', 'dentx', 'dent\\b', 'orthod', 'derma', '\\bpiel\\b', 'visual', 'alergo', 'audio',
  'en casa', 'geriatr', 'ancianato', 'para el dolor', 'unidolor', 'endosalud', 'ambulancia', 'prepagada', '\\bvih\\b',
])

/** Servicios que no son para consultar por dengue. */
const NO_DENGUE = re([
  // boca, ojos, oídos
  'implante', 'sonrisa', 'bucal', '\\boral\\b', '^oral', 'vision', '\\bvista\\b', 'lentes',
  'audiolog', 'auditiv', 'audicion', 'audifono', '\\baudio', '\\boido\\b', 'otorrino',
  // estética, terapias y mente
  'spa\\b', 'laser', 'capilar', 'psicolog', 'psicoped', 'fisioterap', 'terapia', 'terapeut', 'rehabilit',
  'fonoaud', 'nutric', 'quiropr', 'estimulacion', 'neuro', 'sueno',
  // diagnóstico, laboratorio e imágenes
  'laborator', '\\blab\\b', 'synlab', 'patolog', 'citolog', 'diagnost', 'radiolog', 'rayos x', 'imagen', 'ecograf',
  'mamograf', 'angiograf', 'banco de sangre', 'lab\\b', 'dignost',
  // otras especialidades
  'cardiovascular', 'cardio', 'gastro', 'hepatolog', 'ortoped', 'fractura', 'nefro', 'renal', 'dialisis', 'urolog',
  'ginec', 'de la mujer', 'para la mujer', 'alergia', 'reumat', 'endocrin', 'diabet', 'dolor', 'paliativ', 'hemato',
  'especialistas', 'canguro',
  // no es atención al público por enfermedad
  'veterinari', 'farmacia', 'drogueria', 'ocupacional', 'laboral', 'empresarial', 'medicina prepagada',
  'atencion integral en casa', 'en casa', 'domicili', '\\bhogar\\b', 'hospihogar', 'geriatr', 'ancianato', 'funeraria',
])

/** Atención general: lo salva aunque tenga alguna palabra de NO_DENGUE (p. ej. "Policlínico y Laboratorio"). */
const GENERAL = /hospital|centro de salud|puesto de salud|policlin|urgencia|unidad (medica|basica|intermedia)|red de salud|\bese\b|e\.s\.e/

/**
 * Señal mínima de que el lugar atiende personas enfermas. Un nombre sin ninguna ("Provida # 7", "Galileo",
 * "Inversiones …") no se muestra si no tiene urgencias: no se sabe si es consultorio, farmacia u oficina.
 */
const ATENCION = /clinica|centro medico|\bips\b|i\.p\.s|unidad|\buba\b|medic|salud|pediatr|infantil|sanitas|comfandi|coomeva|cruz roja/

export function esCentroParaDengue(c: CentroFiltrable): boolean {
  if (c.tiene_urgencias) return true
  const n = normalizar(c.nombre)
  if (NUNCA.test(n)) return false
  if (GENERAL.test(n) && !/hospihogar/.test(n)) return true
  if (!ATENCION.test(n)) return false
  return !NO_DENGUE.test(n)
}

/** Nombre base para detectar duplicados: "IPS ESE Hospital … - Puesto de Salud Nariño" ≈ "Puesto De Salud Nariño". */
export function nombreBase(nombre: string): string {
  const n = normalizar(nombre)
  const parte = n.includes(' - ') ? n.split(' - ').pop()! : n
  return parte.replace(/\b(ips|e\.?s\.?e\.?|empresa social del estado|sede)\b/g, ' ').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Prefiere el registro más completo: con urgencias, con ubicación y con teléfono. */
const puntaje = (c: CentroFiltrable) => (c.tiene_urgencias ? 4 : 0) + (c.lat != null && c.lon != null ? 2 : 0) + (c.telefono ? 1 : 0)

export function filtrarCentros<T extends CentroFiltrable>(centros: T[]): T[] {
  const porNombre = new Map<string, T>()
  for (const c of centros) {
    if (!esCentroParaDengue(c)) continue
    const k = nombreBase(c.nombre)
    const previo = porNombre.get(k)
    if (!previo || puntaje(c) > puntaje(previo)) porNombre.set(k, c)
  }
  // Conserva el orden original de los que quedan.
  const quedan = new Set(porNombre.values())
  return centros.filter((c) => quedan.has(c))
}
