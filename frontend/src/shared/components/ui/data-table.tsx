import type { ReactNode } from 'react';

import { cn } from '../../lib/format';

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T>({ columns, rows, rowKey, empty = 'Sin registros', onRowClick }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; empty?: string; onRowClick?: (row: T) => void }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn('px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600', c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-3 py-8 text-center text-slate-500">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr key={rowKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cn(onRowClick && 'cursor-pointer hover:bg-brand-50')}>
              {columns.map((c) => (
                <td key={c.key} className={cn('px-3 py-2 align-top text-slate-700', c.className)}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, totalPages, totalCount, onChange }: { page: number; totalPages: number; totalCount: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return <p className="mt-2 text-xs text-slate-500">{totalCount} registro(s)</p>;
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
      <span>
        Página {page} de {totalPages} · {totalCount} registro(s)
      </span>
      <div className="flex gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className="rounded border border-slate-300 px-2 py-1 disabled:opacity-40">
          Anterior
        </button>
        <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="rounded border border-slate-300 px-2 py-1 disabled:opacity-40">
          Siguiente
        </button>
      </div>
    </div>
  );
}
