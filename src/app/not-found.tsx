import Link from 'next/link';
import { SearchBar } from '@/components/SearchBar';
import { CATEGORIES } from '@/lib/config/categories';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">404 — Page Not Found</p>
      <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
        We couldn&rsquo;t find that calculator page.
      </h1>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
        Search our 500+ calculators below or browse by category.
      </p>

      <div className="mx-auto mt-6 max-w-xl text-left">
        <SearchBar size="hero" />
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Link
          href="/"
          className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Back to Homepage
        </Link>
        {CATEGORIES.slice(0, 5).map((c) => (
          <Link
            key={c.id}
            href={`/${c.slug}/`}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {c.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
