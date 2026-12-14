'use client';

import { Select } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';

import { useInventoryUnit } from '../context/inventory-unit-context';
import type { ItemsData } from '../types/inventory.types';

/** INV-06 AW: elige un enlace registrado en Servicios de Internet (INV-08) del borrador de la unidad. */
export function InternetLinkSelect({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const unitId = useInventoryUnit();
  const { data, loading } = useApi<ItemsData>(unitId ? `/inventories/${unitId}/contexts/SERVICIOS_INTERNET/items` : null, { version: 'draft' });
  const links = data?.items ?? [];
  const known = links.some((l) => l.linkIdentifier === value);
  const label = (attrs: Record<string, unknown>, id?: string) => {
    const provider = data?.catalogLabels[String(attrs.providerId)];
    return provider ? `${id} — ${provider}` : (id ?? '');
  };

  return (
    <Select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled || loading}
      placeholder={loading ? 'Cargando enlaces…' : links.length ? 'Sin enlace asociado' : 'No hay enlaces en Servicios de Internet'}
    >
      {links.map((l) => (
        <option key={l.id} value={l.linkIdentifier}>
          {label(l.attributes, l.linkIdentifier)}
        </option>
      ))}
      {value && !known && !loading && <option value={value}>{value} (no registrado: elija un enlace válido)</option>}
    </Select>
  );
}
