import { API_URL } from '../config/env';
import type { Query } from '../types/api';
import { getAccessToken } from './access-token';

/** Error normalizado a partir de la respuesta JSend del api-gateway. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export const UNAUTHORIZED_EVENT = 'sgit:unauthorized';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Query) {
  const url = new URL(API_URL + path, window.location.origin);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === undefined || v === null || v === '') continue;
    url.searchParams.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  return url.toString();
}

/**
 * Cliente HTTP único: adjunta el Bearer, desenvuelve `{ status, data }` y lanza ApiError.
 * Solo envía Content-Type cuando hay cuerpo (Fastify rechaza JSON vacío).
 */
export async function api<T>(path: string, { method = 'GET', body, query, signal }: RequestOptions = {}): Promise<T> {
  const token = await getAccessToken();
  const headers: Record<string, string> = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError('No se pudo conectar con el servidor. Verifique su conexión.', 0);
  }

  const json = await response.json().catch(() => null);
  if (!response.ok || json?.status === 'fail' || json?.status === 'error') {
    if (response.status === 401 && token && typeof window !== 'undefined') window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    const message = Array.isArray(json?.message) ? json.message.join('. ') : (json?.message ?? `Error ${response.status}`);
    throw new ApiError(message, response.status, json?.data);
  }
  return (json?.data ?? json) as T;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado');
