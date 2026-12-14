'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/shared/lib/format';

const TABS = [
  { href: '/administracion/usuarios', label: 'Usuarios', code: 'ADM-01' },
  { href: '/administracion/perfiles', label: 'Perfiles y permisos', code: 'ADM-02' },
  { href: '/administracion/catalogos', label: 'Catálogos', code: 'ADM-04' },
  { href: '/administracion/contextos', label: 'Contextos por tipo de unidad', code: 'ADM-05' },
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <div className="mb-6 flex flex-wrap gap-1 border-b border-slate-200">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn('-mb-px border-b-2 px-4 py-2 text-sm', pathname.startsWith(t.href) ? 'border-brand-600 font-semibold text-brand-700' : 'border-transparent text-slate-600 hover:text-slate-900')}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
