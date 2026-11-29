import type { Metadata } from 'next';
import Link from 'next/link';
import { CalculatorCard } from '@/components/CalculatorCard';
import { SearchBar } from '@/components/SearchBar';
import { CATEGORIES } from '@/lib/config/categories';
import { SITE_CONFIG } from '@/lib/config/site';
import { searchCalculators } from '@/lib/registry';
import type { CategoryId } from '@/lib/types/calculator';

export const metadata: Metadata = {
  title: `Search Calculators | ${SITE_CONFIG.brandName}`,
  description: 'Search over 500 free online calculators by keyword, formula, or category.',
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { q = '', category = '' } = await searchParams;
  const catFilter = CATEGORIES.some((c) => c.id === category) ? (category as CategoryId) : undefined;
  const results = searchCalculators(q, { category: catFilter, limit: 48 });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
        Search Calculators
      </h1>
      <div className="mt-4 max-w-2xl">
        <SearchBar size="hero" autoFocus />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={q ? `/search/?q=${encodeURIComponent(q)}` : '/search/'}
          className={`rounded-full border px-3 py-1 text-xs font-medium ${
            !catFilter
              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          All Categories
        </Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c.id}
            href={`/search/?q=${encodeURIComponent(q)}&category=${c.id}`}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${
              catFilter === c.id
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {c.name}
          </Link>
        ))}
      </div>

      <p className="mt-6 text-sm text-slate-600 dark:text-slate-400">
        {q
          ? `Showing ${results.length} result${results.length === 1 ? '' : 's'} for "${q}"`
          : `Showing ${results.length} popular calculators`}
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((calc) => (
          <CalculatorCard key={calc.id} calculator={calc} />
        ))}
      </div>
    </div>
  );
}
