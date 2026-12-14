'use client';

import { CatalogSelect } from '@/modules/catalogs';
import { Field, Input, Select, Textarea } from '@/shared/components/ui';

import type { Attributes, FieldSpec } from '../types/inventory.types';
import { InternetLinkSelect } from './internet-link-select';
import { MASK } from '../utils/fields';
import { MultiCatalogSelect } from './multi-catalog-select';

/** Catálogos ampliables desde el formulario (tecnológicos, RN-12). */
const EXTENSIBLE = new Set(['BRAND', 'MODEL', 'CPU', 'OPERATING_SYSTEM', 'SERVER_SERVICE']);

/** Control de un campo según su FieldSpec (contrato definido por el backend). */
export function DynamicField({
  field,
  attrs,
  required,
  error,
  disabled,
  onChange,
}: {
  field: FieldSpec;
  attrs: Attributes;
  required: boolean;
  error?: string;
  disabled?: boolean;
  onChange: (key: string, value: unknown) => void;
}) {
  const value = attrs[field.key];
  const masked = value === MASK;
  const set = (v: unknown) => onChange(field.key, v);
  const hint = masked ? 'Dato protegido: requiere permiso de datos sensibles.' : field.help;

  let control;
  switch (field.type) {
    case 'catalog':
      control = (
        <CatalogSelect
          catalog={field.catalog!}
          value={(value as string) ?? ''}
          onChange={set}
          dependsOnParent={!!field.filterBy}
          parentItemId={field.filterBy ? ((attrs[field.filterBy] as string) ?? '') : undefined}
          allowCreate={EXTENSIBLE.has(field.catalog!)}
          disabled={disabled}
        />
      );
      break;
    case 'catalog-multi':
      control = (
        <MultiCatalogSelect catalog={field.catalog!} value={Array.isArray(value) ? (value as string[]) : []} onChange={set} disabled={disabled} />
      );
      break;
    case 'answer':
      control = (
        <Select value={(value as string) ?? ''} onChange={(e) => set(e.target.value)} disabled={disabled} placeholder="Seleccione…">
          <option value="SI">Sí</option>
          <option value="NO">No</option>
          <option value="NA">No aplica</option>
        </Select>
      );
      break;
    case 'textarea':
      control = (
        <Textarea value={(value as string) ?? ''} onChange={(e) => set(e.target.value)} maxLength={field.maxLength} disabled={disabled || masked} />
      );
      break;
    case 'number':
    case 'integer':
      control = (
        <Input
          type="number"
          inputMode="decimal"
          step={field.type === 'integer' ? 1 : 'any'}
          min={field.min}
          value={value === null || value === undefined ? '' : String(value)}
          onChange={(e) => set(e.target.value)}
          disabled={disabled}
        />
      );
      break;
    case 'internet-link':
      control = <InternetLinkSelect value={(value as string) ?? ''} onChange={set} disabled={disabled} />;
      break;
    case 'date':
      control = <Input type="date" value={(value as string) ?? ''} onChange={(e) => set(e.target.value)} disabled={disabled} />;
      break;
    default:
      control = (
        <Input
          value={(value as string) ?? ''}
          onChange={(e) => set(e.target.value)}
          maxLength={field.maxLength}
          disabled={disabled || masked}
          placeholder={field.type === 'ip' ? 'Ej.: 192.168.1.10' : undefined}
        />
      );
  }

  return (
    <Field label={field.label} required={required} error={error} hint={hint}>
      {control}
    </Field>
  );
}
