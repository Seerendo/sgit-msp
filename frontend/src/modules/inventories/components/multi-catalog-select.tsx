'use client';

import { useCatalogItems } from '@/modules/catalogs';

export function MultiCatalogSelect({
  catalog,
  value,
  onChange,
  disabled,
}: {
  catalog: string;
  value: string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
}) {
  const { data } = useCatalogItems(catalog);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <div className="flex flex-wrap gap-2 rounded-md border border-slate-300 bg-white p-2">
      {(data ?? []).map((i) => (
        <label key={i.id} className="flex items-center gap-1.5 rounded bg-slate-50 px-2 py-1 text-xs">
          <input type="checkbox" checked={value.includes(i.id)} onChange={() => toggle(i.id)} disabled={disabled} />
          {i.name}
        </label>
      ))}
      {data && data.length === 0 && <span className="text-xs text-slate-500">Sin valores en el catálogo</span>}
    </div>
  );
}
