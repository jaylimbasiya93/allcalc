import Link from 'next/link';
import { AlertTriangle, BookOpen, CalendarCheck, CheckCircle2, ChevronRight, HelpCircle, Info } from 'lucide-react';
import { CATEGORY_MAP } from '@/lib/config/categories';
import { SITE_CONFIG } from '@/lib/config/site';
import { runCalculation } from '@/lib/engines';
import { getRelatedCalculators } from '@/lib/registry';
import type { CalculatorDefinition } from '@/lib/types/calculator';
import { AdSlot } from './AdSlot';
import { CalculatorCard } from './CalculatorCard';
import { CalculatorWorkspace } from './CalculatorWorkspace';

interface CalculatorPageContentProps {
  calculator: CalculatorDefinition;
}

export function CalculatorPageContent({ calculator }: CalculatorPageContentProps) {
  const cat = CATEGORY_MAP[calculator.category];
  const related = getRelatedCalculators(calculator, 6);

  // Compute live worked example on server for SEO indexable content
  let workedExampleOutput = null;
  try {
    workedExampleOutput = runCalculation(calculator, calculator.example.inputs, {
      currency: calculator.supportsCountry?.includes('IN') && !calculator.supportsCountry?.includes('US') ? 'INR' : 'USD',
      country: calculator.supportsCountry?.[0] || 'GLOBAL',
      unitSystem: 'metric',
      precision: calculator.defaultPrecision ?? 2,
    });
  } catch {
    workedExampleOutput = null;
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_CONFIG.siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: cat.name, item: `${SITE_CONFIG.siteUrl}/${cat.slug}/` },
      { '@type': 'ListItem', position: 3, name: calculator.name, item: `${SITE_CONFIG.siteUrl}${calculator.route}` },
    ],
  };

  const webAppLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: calculator.name,
    url: `${SITE_CONFIG.siteUrl}${calculator.route}`,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'All',
    browserRequirements: 'Requires JavaScript',
    description: calculator.description,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  const faqLd =
    calculator.faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: calculator.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        }
      : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppLd) }} />
      {faqLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />}

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="no-print mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <Link href="/" className="hover:text-blue-600 dark:hover:text-blue-400">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href={`/${cat.slug}/`} className="hover:text-blue-600 dark:hover:text-blue-400">
          {cat.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-medium text-slate-800 dark:text-slate-200">{calculator.name}</span>
      </nav>

      {/* H1 & Intro */}
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
            {cat.name}
          </span>
          {calculator.reviewStatus === 'configurable' && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
              Configurable Scheme
            </span>
          )}
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl lg:text-4xl">
          {calculator.name}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          {calculator.shortDescription}
        </p>
      </header>

      <AdSlot placement="header" />

      {/* Interactive Calculator */}
      <CalculatorWorkspace calculator={calculator} />

      <AdSlot placement="in-content" />

      {/* Educational SEO Documentation & Sidebar Layout */}
      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <article className="space-y-8 lg:col-span-8">
          {/* Formula Documentation */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Formula &amp; Methodology
              </h2>
            </div>
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100">
              {calculator.formula}
            </div>
            {calculator.formulaVariables.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {calculator.formulaVariables.map((v, i) => (
                  <li key={i}>
                    <code className="font-semibold text-slate-900 dark:text-white">{v.symbol}</code>: {v.meaning}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Worked Example */}
          {workedExampleOutput && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Step-by-Step Calculation Example
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {calculator.example.explanation}
              </p>
              <div className="mt-4 rounded-xl border border-teal-200/80 bg-teal-50/50 p-4 dark:border-teal-900/60 dark:bg-teal-950/30">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                  Example Output — {workedExampleOutput.primary.label}: {workedExampleOutput.primary.formatted}
                </p>
                <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-slate-700 dark:text-slate-200">
                  {workedExampleOutput.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              </div>
            </section>
          )}

          {/* How to Use & Understanding Results */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              How to Use This {calculator.name}
            </h2>
            <ol className="mt-3 list-inside list-decimal space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {calculator.howToUse.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>

            <h3 className="mt-6 text-lg font-bold text-slate-900 dark:text-white">
              Understanding Your Results
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {calculator.understandingResult}
            </p>

            <h3 className="mt-6 text-lg font-bold text-slate-900 dark:text-white">
              Practical Use Cases
            </h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              {calculator.useCases.map((uc, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                  <span>{uc}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Assumptions & Disclaimers */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Info className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Assumptions &amp; Scope
              </h2>
            </div>
            <ul className="mt-3 list-inside list-disc space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              {calculator.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
            {calculator.disclaimer && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p>{calculator.disclaimer}</p>
              </div>
            )}
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-slate-400">
              <CalendarCheck className="h-3.5 w-3.5" />
              Last reviewed: {calculator.lastReviewed} · Formula v{calculator.formulaVersion}
            </p>
          </section>

          {/* FAQs */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Frequently Asked Questions
              </h2>
            </div>
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {calculator.faqs.map((faq, idx) => (
                <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {faq.question}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </article>

        {/* Sidebar: Related Calculators + Optional Ad */}
        <aside className="space-y-6 lg:col-span-4">
          <AdSlot placement="sidebar" />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Related Calculators
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Explore complementary tools in {cat.name}.
            </p>
            <div className="mt-4 space-y-2.5">
              {related.map((rel) => (
                <CalculatorCard key={rel.id} calculator={rel} showCategory={false} />
              ))}
            </div>
            <Link
              href={`/${cat.slug}/`}
              className="mt-4 inline-flex w-full items-center justify-center rounded-xl border border-slate-200 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400 dark:hover:bg-slate-800"
            >
              View All {cat.name} Calculators →
            </Link>
          </div>
        </aside>
      </div>

      <AdSlot placement="bottom" />
    </div>
  );
}
