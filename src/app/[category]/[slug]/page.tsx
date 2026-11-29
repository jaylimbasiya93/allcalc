import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalculatorPageContent } from '@/components/CalculatorPageContent';
import { SITE_CONFIG } from '@/lib/config/site';
import { ALL_CALCULATORS, getCalculatorByRoute } from '@/lib/registry';

export function generateStaticParams() {
  return ALL_CALCULATORS.map((c) => ({
    category: c.category,
    slug: c.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { category, slug } = await params;
  const calc = getCalculatorByRoute(category, slug);
  if (!calc) return {};

  const canonical = `${SITE_CONFIG.siteUrl}${calc.route}`;
  return {
    title: calc.seoTitle,
    description: calc.metaDescription,
    keywords: [calc.mainKeyword, ...calc.secondaryKeywords],
    alternates: { canonical },
    openGraph: {
      type: 'website',
      title: calc.seoTitle,
      description: calc.metaDescription,
      url: canonical,
      siteName: SITE_CONFIG.brandName,
    },
    twitter: {
      card: 'summary',
      title: calc.seoTitle,
      description: calc.metaDescription,
    },
  };
}

export default async function CalculatorDetailPage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  const calc = getCalculatorByRoute(category, slug);
  if (!calc) notFound();

  return <CalculatorPageContent calculator={calc} />;
}
