'use client';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
      <p className="font-semibold">Ocurrió un error al mostrar esta pantalla.</p>
      <p className="mt-1">{error.message}</p>
      <button type="button" onClick={reset} className="mt-2 font-medium underline">
        Reintentar
      </button>
    </div>
  );
}
