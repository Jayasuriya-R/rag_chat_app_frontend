import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-bold text-slate-900">Page not found</h1>
      <Link href="/" className="text-sm font-medium text-blue-600 hover:underline">
        Back to the app
      </Link>
    </main>
  );
}
