'use client';

import { useEffect, useState } from 'react';

import { catalogsService } from '@/modules/catalogs';

import type { FieldSpec } from '../types/inventory.types';

/**
 * Mapa id → nombre de los catálogos referenciados por condiciones (ej.: Tipo de servidor = "Físico").
 * Las condiciones del backend comparan por nombre de ítem.
 */
export function useCatalogNames(fields: FieldSpec[]) {
  const [names, setNames] = useState<Record<string, string>>({});
  const catalogs = [
    ...new Set(
      fields
        .filter((f) => f.condition?.in)
        .map((f) => fields.find((r) => r.key === f.condition!.field)?.catalog)
        .filter((c): c is string => !!c),
    ),
  ].join(',');

  useEffect(() => {
    if (!catalogs) return;
    Promise.all(catalogs.split(',').map((c) => catalogsService.items(c)))
      .then((lists) => setNames(Object.fromEntries(lists.flat().map((i) => [i.id, i.name]))))
      .catch(() => undefined);
  }, [catalogs]);

  return (id: string) => names[id];
}
