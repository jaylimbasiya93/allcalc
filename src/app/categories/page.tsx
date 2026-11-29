import type { Metadata } from 'next';
import Link from 'next/link';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CATEGORIES } from '@/lib/config/categories';
import { SITE_CONFIG } from '@/lib/config/site';
import { ALL_CALCULATORS, getCalculatorsByCategory } from '@/lib/registry';

export const metadata: Metadata = {
  title: `All Calculator Categories (${ALL_CALCULATORS.length}+ Tools) | ${SITE_CONFIG.brandName}`,
  description: `Browse all 14 calculator categories and ${ALL_CALCULATORS.length}+ free online tools across education, finance, loans, business, salary, health, construction, tech, and math.`,
  alternates: { canonical: `${SITE_CONFIG.siteUrl}/categories/` },
};

export default function CategoriesDirectoryPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          All Calculator Categories
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Explore {ALL_CALCULATORS.length} specialized calculators across 14 categories.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        {CATEGORIES.map((cat) => {
          const items = getCalculatorsByCategory(cat.id);
          return (
            <section
              key={cat.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                    <CategoryIcon name={cat.iconName} className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      <Link href={`/${cat.slug}/`} className="hover:text-blue-600">
                        {cat.name}
                      </Link>
                    </h2>
                    <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                      {items.length} calculators
                    </p>
                  </div>
                </div>
                <Link
                  href={`/${cat.slug}/`}
                  className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Open Category →
                </Link>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {cat.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {items.slice(0, 8).map((c) => (
                  <Link
                    key={c.id}
                    href={c.route}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {c.name}
                  </Link>
                ))}
                {items.length > 8 && (
                  <Link
                    href={`/${cat.slug}/`}
                    className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                  >
                    +{items.length - 8} more
                  </Link>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
