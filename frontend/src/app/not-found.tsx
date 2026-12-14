import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-center">
      <p className="text-5xl font-bold text-brand-700">404</p>
      <p className="text-slate-600">La página solicitada no existe.</p>
      <Link href="/inicio" className="text-brand-700 hover:underline">
        Volver al inicio
      </Link>
    </div>
  );
}
