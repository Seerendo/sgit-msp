'use client';

import { useCallback, useEffect, useState } from 'react';

import { api, ApiError } from '../lib/http';
import type { Query } from '../types/api';

interface State<T> {
  /** Clave de la última respuesta recibida (ruta + parámetros + recarga). */
  key: string | null;
  data: T | undefined;
  error: ApiError | Error | null;
}

/**
 * Lectura declarativa contra el api-gateway. `path = null` desactiva la petición.
 * Cancela la petición anterior cuando cambian ruta o parámetros y conserva los datos
 * previos mientras llega la nueva respuesta (paginación sin parpadeo).
 */
export function useApi<T>(path: string | null, query?: Query) {
  const [state, setState] = useState<State<T>>({ key: null, data: undefined, error: null });
  const [tick, setTick] = useState(0);
  const queryJson = JSON.stringify(query ?? {});
  const key = path ? `${path}|${queryJson}|${tick}` : null;

  useEffect(() => {
    if (!path) return;
    const requestKey = `${path}|${queryJson}|${tick}`;
    const controller = new AbortController();
    api<T>(path, { query: JSON.parse(queryJson) as Query, signal: controller.signal })
      .then((data) => setState({ key: requestKey, data, error: null }))
      .catch((error) => {
        if (error?.name !== 'AbortError') setState((s) => ({ key: requestKey, data: s.data, error }));
      });
    return () => controller.abort();
  }, [path, queryJson, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((updater: (prev: T | undefined) => T | undefined) => setState((s) => ({ ...s, data: updater(s.data) })), []);

  return {
    data: path ? state.data : undefined,
    error: path && state.key === key ? state.error : null,
    loading: !!key && state.key !== key,
    reload,
    setData,
  };
}
