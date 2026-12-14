'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import type { NavItem } from '../../config/navigation';
import { cn } from '../../lib/format';

interface AppShellProps {
  navigation: NavItem[];
  userName: string;
  profileName: string;
  onLogout: () => void;
  onChangePassword: () => void;
  children: ReactNode;
}

/** Estructura visual: barra lateral con el menú institucional y barra superior con el usuario. */
export function AppShell({ navigation, userName, profileName, onLogout, onChangePassword, children }: AppShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 w-64 transform bg-brand-900 text-brand-50 transition-transform lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="border-b border-white/10 px-5 py-4">
          <p className="text-lg font-bold tracking-wide">SGIT-MSP</p>
          <p className="text-xs text-brand-200">Inventarios Tecnológicos</p>
        </div>
        <nav className="space-y-0.5 p-3" aria-label="Menú principal">
          {navigation.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm', active ? 'bg-white/15 font-semibold text-white' : 'text-brand-100 hover:bg-white/10')}
              >
                <span className="w-4 text-center" aria-hidden>
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6">
          <button type="button" className="rounded p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir menú">
            ☰
          </button>
          <p className="hidden text-sm text-slate-500 lg:block">Ministerio de Salud Pública del Ecuador</p>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-800">{userName}</p>
              <p className="text-xs text-slate-500">{profileName}</p>
            </div>
            <button type="button" onClick={onChangePassword} className="rounded px-2 py-1 text-xs text-brand-700 hover:bg-brand-50">
              Cambiar clave
            </button>
            <button type="button" onClick={onLogout} className="rounded px-2 py-1 text-xs text-red-700 hover:bg-red-50">
              Salir
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
