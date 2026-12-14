'use client';

import { useState } from 'react';

import { Button, Input, Select } from '@/shared/components/ui';
import { errorMessage } from '@/shared/lib/http';

import { useCatalogItems } from '../hooks/use-catalog-items';
import { catalogsService } from '../services/catalogs.service';

/**
 * Lista controlada de un catálogo. Para catálogos tecnológicos permite agregar un valor nuevo
 * (la API normaliza y bloquea duplicados, RN-12).
 */
export function CatalogSelect({
  catalog,
  value,
  onChange,
  parentItemId,
  dependsOnParent,
  allowCreate,
  disabled,
  id,
}: {
  catalog: string;
  value: string;
  onChange: (id: string) => void;
  parentItemId?: string;
  dependsOnParent?: boolean;
  allowCreate?: boolean;
  disabled?: boolean;
  id?: string;
}) {
  const { data, reload } = useCatalogItems(catalog, dependsOnParent ? (parentItemId ?? '') : undefined);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const waitingParent = dependsOnParent && !parentItemId;

  async function add() {
    setError(null);
    try {
      const item = await catalogsService.createItem(catalog, name.trim(), dependsOnParent ? parentItemId : undefined);
      reload();
      onChange(item.id);
      setAdding(false);
      setName('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex gap-1">
        <Select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled || waitingParent} placeholder={waitingParent ? 'Seleccione primero el valor superior' : 'Seleccione…'}>
          {(data ?? []).map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </Select>
        {allowCreate && !disabled && !waitingParent && (
          <Button variant="secondary" size="sm" onClick={() => setAdding((a) => !a)} title="Agregar valor al catálogo">
            +
          </Button>
        )}
      </div>
      {adding && (
        <div className="flex gap-1">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nuevo valor" maxLength={150} />
          <Button size="sm" onClick={add} disabled={!name.trim()}>
            Agregar
          </Button>
        </div>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
