'use client';

import { useEffect, useState } from 'react';

import { inventoriesService } from '../services/inventories.service';
import type { ContextDefinition } from '../types/inventory.types';

let cache: Promise<ContextDefinition[]> | null = null;

/** Definiciones de los 8 contextos (campos, preguntas, columnas Excel). Se cargan una sola vez. */
export function useContextDefinitions() {
  const [definitions, setDefinitions] = useState<ContextDefinition[] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    cache ??= inventoriesService.contexts();
    cache.then(setDefinitions).catch((e) => {
      cache = null;
      setError(e);
    });
  }, []);
  return { definitions, error };
}
