import type { ReactNode } from 'react';

export function AuthCard({ title, code, children }: { title: string; code: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <p className="text-2xl font-bold text-brand-700">SGIT-MSP</p>
          <p className="text-xs text-slate-500">Sistema de Gestión de Inventarios Tecnológicos</p>
          <h1 className="mt-4 text-lg font-semibold text-slate-800">
            {title} <span className="font-mono text-[11px] text-slate-400">{code}</span>
          </h1>
        </div>
        {children}
      </div>
    </div>
  );
}
