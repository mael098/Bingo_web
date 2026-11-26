export interface ConfiguracionPersistencia {
  metaPromocion: number;
  metaVotacion: number;
  refrescoSegundos: number;
}

export const CONFIGURACION_DEFAULT: ConfiguracionPersistencia = {
  metaPromocion: 60,
  metaVotacion: 30,
  refrescoSegundos: 12,
};

const STORAGE_KEY = 'persistencia_config';

function normalizarNumero(valor: unknown, fallback: number, min: number, max: number): number {
  const num = Number(valor);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function normalizarConfiguracion(raw: unknown): ConfiguracionPersistencia {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    metaPromocion: normalizarNumero(obj.metaPromocion, CONFIGURACION_DEFAULT.metaPromocion, 0, 100),
    metaVotacion: normalizarNumero(obj.metaVotacion, CONFIGURACION_DEFAULT.metaVotacion, 0, 100),
    refrescoSegundos: Math.round(
      normalizarNumero(obj.refrescoSegundos, CONFIGURACION_DEFAULT.refrescoSegundos, 1, 3600),
    ),
  };
}

function leerLocalStorage(): ConfiguracionPersistencia | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizarConfiguracion(JSON.parse(raw));
  } catch {
    return null;
  }
}

function guardarLocalStorage(config: ConfiguracionPersistencia): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignorar errores de cuota/modo privado en localStorage.
  }
}

function esRespuestaJson(response: Response): boolean {
  const contentType = response.headers.get('content-type') ?? '';
  return contentType.includes('application/json');
}

export async function cargarPersistencia(signal?: AbortSignal): Promise<ConfiguracionPersistencia> {
  try {
    const response = await fetch('/api/persistencia', {
      cache: 'no-store',
      signal,
    });
    if (response.ok && esRespuestaJson(response)) {
      const config = normalizarConfiguracion(await response.json());
      guardarLocalStorage(config);
      return config;
    }
  } catch (error) {
    if (signal?.aborted) throw error;
  }

  const local = leerLocalStorage();
  if (local) return local;

  try {
    const response = await fetch('/persistencia.json', {
      cache: 'no-store',
      signal,
    });
    if (response.ok && esRespuestaJson(response)) {
      return normalizarConfiguracion(await response.json());
    }
  } catch (error) {
    if (signal?.aborted) throw error;
  }

  return { ...CONFIGURACION_DEFAULT };
}

export async function guardarPersistencia(
  config: ConfiguracionPersistencia,
): Promise<{ config: ConfiguracionPersistencia; destino: 'archivo' | 'navegador' }> {
  const normalizada = normalizarConfiguracion(config);

  try {
    const response = await fetch('/api/persistencia', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalizada),
    });
    if (response.ok && esRespuestaJson(response)) {
      const guardada = normalizarConfiguracion(await response.json());
      guardarLocalStorage(guardada);
      return { config: guardada, destino: 'archivo' };
    }
  } catch {
    // Sin servidor de escritura disponible; se respalda en el navegador.
  }

  guardarLocalStorage(normalizada);
  return { config: normalizada, destino: 'navegador' };
}
