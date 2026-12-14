import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'SGIT-MSP', template: '%s · SGIT-MSP' },
  description: 'Sistema de Gestión de Inventarios Tecnológicos — Ministerio de Salud Pública',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
