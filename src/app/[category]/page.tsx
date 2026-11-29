import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { CalculatorCard } from '@/components/CalculatorCard';
import { CategoryIcon } from '@/components/CategoryIcon';
import { SearchBar } from '@/components/SearchBar';
import { CATEGORIES, CATEGORY_MAP } from '@/lib/config/categories';
import { SITE_CONFIG } from '@/lib/config/site';
import { getCalculatorsByCategory } from '@/lib/registry';
import type { CategoryId } from '@/lib/types/calculator';

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const meta = CATEGORY_MAP[category as CategoryId];
  if (!meta) return {};
  return {
    title: `${meta.seoTitle} | ${SITE_CONFIG.brandName}`,
    description: meta.metaDescription,
    alternates: { canonical: `${SITE_CONFIG.siteUrl}/${meta.slug}/` },
    openGraph: {
      title: `${meta.seoTitle} | ${SITE_CONFIG.brandName}`,
      description: meta.metaDescription,
      url: `${SITE_CONFIG.siteUrl}/${meta.slug}/`,
    },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const meta = CATEGORY_MAP[category as CategoryId];
  if (!meta) notFound();

  const calculators = getCalculatorsByCategory(meta.id);

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_CONFIG.siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: meta.name, item: `${SITE_CONFIG.siteUrl}/${meta.slug}/` },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <Link href="/" className="hover:text-blue-600">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/categories/" className="hover:text-blue-600">Categories</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-slate-800 dark:text-slate-200">{meta.name}</span>
      </nav>

      <header className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <CategoryIcon name={meta.iconName} className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {meta.name} Calculators
            </h1>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              {calculators.length} Verified Calculators
            </p>
          </div>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {meta.description}
        </p>
        <div className="mt-5 max-w-xl">
          <SearchBar
            size="compact"
            categoryFilter={meta.id}
            placeholder={`Filter within ${meta.name}...`}
          />
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {calculators.map((calc) => (
          <CalculatorCard key={calc.id} calculator={calc} showCategory={false} />
        ))}
      </div>
    </div>
  );
}
