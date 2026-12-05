/**
 * Resolución de la URL base de la API para el módulo offline.
 *
 * Prioriza `import.meta.env.VITE_API_URL` cuando está definida.
 * Si no está definida:
 * - En desarrollo Vite (`DEV === true`), usa `http://localhost:8000`.
 * - En producción / Static Site, usa `''` (rutas relativas al mismo origen).
 */

interface EntornoViteMinimo {
  VITE_API_URL?: unknown;
  DEV?: unknown;
}

function leerEntornoVite(): EntornoViteMinimo | undefined {
  return (import.meta as unknown as { env?: EntornoViteMinimo }).env;
}

/**
 * Normaliza una URL base eliminando espacios y barras finales redundantes.
 */
function normalizarBase(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/**
 * Devuelve la URL base de la API sin barra final.
 */
export function resolverApiBase(): string {
  const env = leerEntornoVite();
  const configurada = env?.VITE_API_URL;

  if (typeof configurada === 'string' && configurada.trim() !== '') {
    return normalizarBase(configurada);
  }

  if (env?.DEV === true) {
    return 'http://localhost:8000';
  }

  return '';
}

/**
 * Construye la URL completa para una ruta de la API (por ejemplo `'/v1/sync'`).
 */
export function construirUrlApi(ruta: string): string {
  const base = resolverApiBase();
  const rutaNormalizada = ruta.startsWith('/') ? ruta : `/${ruta}`;
  return `${base}${rutaNormalizada}`;
}
