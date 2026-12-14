'use client';

import { useState } from 'react';

import { Input, Select } from '@/shared/components/ui';
import { UNIT_TYPE_LABEL, type UnitType } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { useDebounced } from '@/shared/hooks/use-debounced';
import type { Paginated } from '@/shared/types/api';

import type { OrgUnit } from '../types/unit.types';

/**
 * Selector de unidad con búsqueda por código oficial o nombre.
 * Por defecto solo lista unidades activas asignadas al usuario (ADMIN: todas); `scope="all"`
 * permite elegir cualquier unidad visible (ej.: unidad superior al crear una unidad).
 */
export function UnitPicker({
  value,
  onChange,
  types,
  placeholder = 'Seleccione una unidad',
  disabled,
  scope = 'assigned',
}: {
  value: string;
  onChange: (id: string, unit?: OrgUnit) => void;
  types?: UnitType[];
  placeholder?: string;
  disabled?: boolean;
  scope?: 'assigned' | 'all';
}) {
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const { data } = useApi<Paginated<OrgUnit>>('/units', { search: term, size: 50, type: types?.length === 1 ? types[0] : undefined, onlyAssigned: scope === 'assigned' || undefined });
  const options = (data?.items ?? []).filter((u) => u.active && (!types || types.includes(u.type)));

  return (
    <div className="@container">
      <div className="flex flex-col gap-2 @lg:flex-row">
      <Input placeholder="Buscar por código o nombre…" value={search} onChange={(e) => setSearch(e.target.value)} disabled={disabled} className="@lg:max-w-56" />
      <Select value={value} placeholder={placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value, options.find((u) => u.id === e.target.value))}>
        {options.map((u) => (
          <option key={u.id} value={u.id}>
            {u.officialCode} — {u.name} ({UNIT_TYPE_LABEL[u.type]})
          </option>
        ))}
      </Select>
      </div>
    </div>
  );
}
