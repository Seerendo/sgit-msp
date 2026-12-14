'use client';

import { useApi } from '@/shared/hooks/use-api';

import type { CatalogItem } from '../types/catalog.types';

/** Ítems activos de un catálogo; `parentItemId` filtra catálogos dependientes (Modelo por Marca). */
export function useCatalogItems(code: string | undefined, parentItemId?: string, enabled = true) {
  const needsParent = parentItemId !== undefined;
  const path = code && enabled && (!needsParent || parentItemId) ? `/catalogs/${code}/items` : null;
  return useApi<CatalogItem[]>(path, needsParent ? { parentItemId } : undefined);
}
