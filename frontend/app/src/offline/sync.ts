/**
 * Servicio de sincronización por lotes hacia `POST /v1/sync` (Contratos 4 y 6).
 *
 * Características:
 * - Lee registros con `estado_sync === 'pendiente'` en evaluaciones, tests y reportes.
 * - Serializa payloads estrictos del Contrato 4 (sin `estado_sync`, `error_sync` ni campos extra).
 * - Envía en lotes de máximo 50 registros.
 * - Marca aceptados como `'enviado'` y rechazados como `'error'` con `error_sync = motivo`.
 * - Ante error de red o HTTP 429/5xx, mantiene `'pendiente'` y reintenta con backoff exponencial (1s..60s).
 * - Lock en memoria para evitar envíos concurrentes simultáneos.
 * - Sin Background Sync API (no soportada en Safari iOS); usa inicio con red y evento `online`.
 */

import { construirUrlApi } from './apiBase';
import { db } from './db';
import { pendientes, tablaParaTipo } from './storage';
import type {
  LoteSyncRespuesta,
  NivelLugar,
  NivelSintomas,
  RangoEdad,
  RegistroEvaluacionLugarSync,
  RegistroLocal,
  RegistroReporteSync,
  RegistroSyncPayload,
  RegistroTestSintomasSync,
  RespuestaSintoma,
  RespuestasLugarSync,
  ResultadoSync,
  TipoReporte,
} from './types';

const TAMANO_LOTE = 50;
const BACKOFF_INICIAL_MS = 1_000;
const BACKOFF_MAXIMO_MS = 60_000;
const TIMEOUT_SYNC_MS = 15_000;

const CLAVES_RESPUESTAS_LUGAR = [
  'zona',
  'agua_almacenada',
  'cortes_agua',
  'llantas',
  'basura',
  'recipientes',
  'vegetacion',
  'lluvia_2s',
  'calor',
  'casos_cerca',
] as const;

type ObservadorSync = (resultado: ResultadoSync) => void;

let syncEnVuelo: Promise<ResultadoSync> | null = null;
let reintentoSolicitadoDuranteVuelo = false;
let intentosFallidos = 0;
let temporizadorReintento: ReturnType<typeof setTimeout> | null = null;
let autoSyncActivos = 0;
const observadores = new Set<ObservadorSync>();

function hayConexion(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

function limpiarTemporizadorReintento(): void {
  if (temporizadorReintento !== null) {
    clearTimeout(temporizadorReintento);
    temporizadorReintento = null;
  }
}

function notificarObservadores(resultado: ResultadoSync): void {
  for (const observador of observadores) {
    try {
      observador(resultado);
    } catch {
      // Un fallo en el callback de UI no debe interrumpir el ciclo de sync.
    }
  }
}

function calcularEsperaBackoffMs(intento: number): number {
  return Math.min(BACKOFF_MAXIMO_MS, BACKOFF_INICIAL_MS * 2 ** intento);
}

function programarReintento(): void {
  limpiarTemporizadorReintento();
  if (!hayConexion()) {
    return;
  }
  const esperaMs = calcularEsperaBackoffMs(intentosFallidos);
  intentosFallidos += 1;

  temporizadorReintento = setTimeout(() => {
    temporizadorReintento = null;
    if (hayConexion()) {
      void enviarAhora();
    }
  }, esperaMs);
}

function limpiarRespuestasLugar(crudo: unknown): RespuestasLugarSync {
  const origen =
    crudo && typeof crudo === 'object' && !Array.isArray(crudo)
      ? (crudo as Record<string, unknown>)
      : {};
  const limpias: Record<string, unknown> = {};
  for (const clave of CLAVES_RESPUESTAS_LUGAR) {
    if (origen[clave] !== undefined) {
      limpias[clave] = origen[clave];
    }
  }
  return limpias as unknown as RespuestasLugarSync;
}

/**
 * Construye el payload estricto del Contrato 4 a partir de un `RegistroLocal`,
 * excluyendo propiedades internas de Dexie (`estado_sync`, `error_sync`) y campos extra
 * que el backend rechazaría por `extra="forbid"`.
 */
export function construirPayloadRegistro(registro: RegistroLocal): RegistroSyncPayload {
  const base = {
    id: registro.id,
    creado_en: registro.creado_en,
    cod_divipola: registro.cod_divipola,
    celda_geo: registro.celda_geo ?? null,
  };

  switch (registro.tipo) {
    case 'evaluacion_lugar': {
      const payload: RegistroEvaluacionLugarSync = {
        ...base,
        tipo: 'evaluacion_lugar',
        respuestas: limpiarRespuestasLugar(registro.respuestas),
        probabilidad: (registro.probabilidad as number | null | undefined) ?? null,
        nivel: registro.nivel as NivelLugar,
        version_modelo: (registro.version_modelo as string | null | undefined) ?? null,
        version_reglas: (registro.version_reglas as string | null | undefined) ?? null,
      };
      return payload;
    }

    case 'test_sintomas': {
      const sintomasCrudos =
        registro.sintomas && typeof registro.sintomas === 'object' && !Array.isArray(registro.sintomas)
          ? (registro.sintomas as Record<string, RespuestaSintoma>)
          : {};
      const payload: RegistroTestSintomasSync = {
        ...base,
        tipo: 'test_sintomas',
        rango_edad: registro.rango_edad as RangoEdad,
        sintomas: { ...sintomasCrudos },
        dias_enfermedad: (registro.dias_enfermedad as number | null | undefined) ?? null,
        signo_alarma: registro.signo_alarma as boolean,
        recomienda_prueba: (registro.recomienda_prueba as boolean | undefined) ?? false,
        nivel: registro.nivel as NivelSintomas,
        probabilidad: (registro.probabilidad as number | null | undefined) ?? null,
        version_modelo: (registro.version_modelo as string | null | undefined) ?? null,
        version_reglas: (registro.version_reglas as string | null | undefined) ?? null,
      };
      return payload;
    }

    case 'reporte': {
      const payload: RegistroReporteSync = {
        ...base,
        tipo: 'reporte',
        tipo_reporte: registro.tipo_reporte as TipoReporte,
        descripcion: (registro.descripcion as string | null | undefined) ?? null,
      };
      return payload;
    }

    default: {
      const exhaustivo: never = registro.tipo;
      throw new Error(`Tipo de registro no soportado para sync: ${String(exhaustivo)}`);
    }
  }
}

async function leerTodosPendientes(): Promise<RegistroLocal[]> {
  const [evaluaciones, tests, reportes] = await Promise.all([
    db.evaluaciones.where('estado_sync').equals('pendiente').toArray(),
    db.tests.where('estado_sync').equals('pendiente').toArray(),
    db.reportes.where('estado_sync').equals('pendiente').toArray(),
  ]);

  return [...evaluaciones, ...tests, ...reportes].sort((a, b) =>
    a.creado_en.localeCompare(b.creado_en),
  );
}

async function aplicarResultadoLoteEnDexie(
  lote: RegistroLocal[],
  respuesta: LoteSyncRespuesta,
): Promise<{ aceptados: number; rechazados: number }> {
  const porId = new Map<string, RegistroLocal>();
  for (const registro of lote) {
    porId.set(registro.id, registro);
  }

  const idsAceptados = Array.isArray(respuesta.aceptados) ? respuesta.aceptados : [];
  const listaRechazados = Array.isArray(respuesta.rechazados) ? respuesta.rechazados : [];

  await db.transaction(
    'rw',
    [db.evaluaciones, db.tests, db.reportes],
    async () => {
      for (const id of idsAceptados) {
        const registro = porId.get(id);
        if (!registro) {
          continue;
        }
        await tablaParaTipo(registro.tipo).update(id, {
          estado_sync: 'enviado',
          error_sync: null,
        });
      }

      for (const item of listaRechazados) {
        if (!item?.id) {
          continue;
        }
        const registro = porId.get(item.id);
        if (!registro) {
          continue;
        }
        await tablaParaTipo(registro.tipo).update(item.id, {
          estado_sync: 'error',
          error_sync: item.motivo || 'Rechazado por el servidor',
        });
      }
    },
  );

  return {
    aceptados: idsAceptados.length,
    rechazados: listaRechazados.length,
  };
}

async function enviarLoteAlServidor(
  lote: RegistroLocal[],
): Promise<
  | { ok: true; datos: LoteSyncRespuesta }
  | { ok: false; reintentable: boolean; error: string }
> {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_SYNC_MS);

  try {
    const respuesta = await fetch(construirUrlApi('/v1/sync'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        registros: lote.map(construirPayloadRegistro),
      }),
      signal: controlador.signal,
    });

    if (respuesta.status === 429 || respuesta.status === 408 || respuesta.status >= 500) {
      return {
        ok: false,
        reintentable: true,
        error: `Error temporal del servidor (HTTP ${respuesta.status})`,
      };
    }

    if (!respuesta.ok) {
      return {
        ok: false,
        reintentable: false,
        error: `Error en solicitud de sincronización (HTTP ${respuesta.status})`,
      };
    }

    const datos = (await respuesta.json()) as LoteSyncRespuesta;
    return { ok: true, datos };
  } catch (err) {
    const detalle = err instanceof Error ? err.message : 'Error de red';
    return {
      ok: false,
      reintentable: true,
      error: detalle || 'Error de red al sincronizar',
    };
  } finally {
    clearTimeout(temporizador);
  }
}

async function ejecutarCicloSync(): Promise<ResultadoSync> {
  limpiarTemporizadorReintento();

  let totalAceptados = 0;
  let totalRechazados = 0;
  let errorRed: string | undefined;

  while (true) {
    reintentoSolicitadoDuranteVuelo = false;
    const listaPendientes = await leerTodosPendientes();

    if (listaPendientes.length === 0) {
      intentosFallidos = 0;
      break;
    }

    if (!hayConexion()) {
      errorRed = 'Sin conexión a internet';
      break;
    }

    let falloLote = false;
    for (let i = 0; i < listaPendientes.length; i += TAMANO_LOTE) {
      const lote = listaPendientes.slice(i, i + TAMANO_LOTE);
      const envio = await enviarLoteAlServidor(lote);

      if (!envio.ok) {
        falloLote = true;
        errorRed = envio.error;
        if (envio.reintentable) {
          programarReintento();
        }
        break;
      }

      intentosFallidos = 0;
      const conteo = await aplicarResultadoLoteEnDexie(lote, envio.datos);
      totalAceptados += conteo.aceptados;
      totalRechazados += conteo.rechazados;
    }

    if (falloLote || !reintentoSolicitadoDuranteVuelo) {
      break;
    }
  }

  const resultado: ResultadoSync = {
    aceptados: totalAceptados,
    rechazados: totalRechazados,
    pendientes: await pendientes(),
    ...(errorRed ? { error_red: errorRed } : {}),
  };

  notificarObservadores(resultado);
  return resultado;
}

/**
 * Envía los registros `'pendiente'` en lotes de hasta 50 a `POST /v1/sync`.
 * Evita envíos concurrentes con un lock en memoria.
 */
export async function enviarAhora(): Promise<ResultadoSync> {
  if (syncEnVuelo) {
    reintentoSolicitadoDuranteVuelo = true;
    return syncEnVuelo;
  }

  syncEnVuelo = ejecutarCicloSync().finally(() => {
    syncEnVuelo = null;
  });

  return syncEnVuelo;
}

/**
 * Inicia la sincronización automática compatible con iOS/Android:
 * - Dispara `enviarAhora()` al iniciar si hay conexión.
 * - Escucha el evento `window 'online'` para reintentar al recuperar red.
 * - Devuelve una función de limpieza para remover listeners y temporizadores.
 */
export function iniciarAutoSync(onChange?: ObservadorSync): () => void {
  autoSyncActivos += 1;
  if (onChange) {
    observadores.add(onChange);
  }

  const alRecuperarConexion = () => {
    intentosFallidos = 0;
    limpiarTemporizadorReintento();
    void enviarAhora();
  };

  const tieneWindow = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
  if (tieneWindow) {
    window.addEventListener('online', alRecuperarConexion);
  }

  if (hayConexion()) {
    void enviarAhora();
  }

  let limpiado = false;
  return () => {
    if (limpiado) {
      return;
    }
    limpiado = true;

    if (onChange) {
      observadores.delete(onChange);
    }
    if (tieneWindow) {
      window.removeEventListener('online', alRecuperarConexion);
    }

    autoSyncActivos = Math.max(0, autoSyncActivos - 1);
    if (autoSyncActivos === 0) {
      limpiarTemporizadorReintento();
    }
  };
}
