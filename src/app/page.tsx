import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Calculator, CheckCircle2, Flame, Globe2, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { AdSlot } from '@/components/AdSlot';
import { CalculatorCard } from '@/components/CalculatorCard';
import { CategoryIcon } from '@/components/CategoryIcon';
import { SavedCalculatorsSection } from '@/components/SavedCalculatorsSection';
import { SearchBar } from '@/components/SearchBar';
import { CATEGORIES } from '@/lib/config/categories';
import { POPULAR_SEARCH_KEYWORDS, SITE_CONFIG } from '@/lib/config/site';
import { ALL_CALCULATORS, getCalculatorsByCategory, getTaggedCalculators, searchCalculators } from '@/lib/registry';

export const metadata: Metadata = {
  title: `${SITE_CONFIG.brandName} — Every Calculation. One Place. (${ALL_CALCULATORS.length}+ Free Calculators)`,
  description:
    'Every calculation you need, all in one place. Free online calculators for education, finance, loans, business, salary, health, construction, technology, and daily life.',
  alternates: { canonical: `${SITE_CONFIG.siteUrl}/` },
};

const HOME_FAQS = [
  {
    question: `Are all ${ALL_CALCULATORS.length}+ calculators on ${SITE_CONFIG.brandName} free to use?`,
    answer: `Yes. Every calculator on ${SITE_CONFIG.brandName} is completely free with no registration, paywalls, or usage caps.`,
  },
  {
    question: 'Do calculations run privately without uploading my personal data?',
    answer:
      'Yes. All formulas run locally inside your browser. Your inputs, saved favorites, and calculation history stay on your device.',
  },
  {
    question: `Does ${SITE_CONFIG.brandName} support international currencies and metric/imperial units?`,
    answer:
      'Yes. Financial, loan, salary, and shopping calculators support USD, INR, GBP, EUR, CAD, AUD, and more, while health and construction tools support metric and imperial units.',
  },
  {
    question: 'How are university grading and regional tax rules handled?',
    answer:
      'University converters (such as GTU, VNSGU, VTU, Mumbai, Pune, Anna, and Delhi University) and payroll calculators clearly display the underlying scheme, fiscal year, and configurable multipliers so you can match your official circular.',
  },
];

export default function HomePage() {
  const popular = getTaggedCalculators('popular', 8);
  const trending = getTaggedCalculators('trending', 4);
  const featured = getTaggedCalculators('featured', 4);
  const recentlyAdded = ALL_CALCULATORS.slice(-4);
  const indiaHighlights = getTaggedCalculators('india', 6);

  const webSiteLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_CONFIG.brandName,
    url: SITE_CONFIG.siteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_CONFIG.siteUrl}/search/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: HOME_FAQS.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />

      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-gradient-to-b from-white via-blue-50/30 to-slate-50 py-12 dark:border-slate-800 dark:from-slate-950 dark:via-blue-950/10 dark:to-slate-950 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
            <Calculator className="h-3.5 w-3.5" />
            <span>{ALL_CALCULATORS.length} Verified Online Calculators Across 14 Categories</span>
          </div>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
            Every calculation you need, all in one place.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 dark:text-slate-300 sm:text-lg">
            Free online calculators for education, finance, business, health, construction, technology and everyday life.
          </p>

          <div className="mx-auto mt-7 max-w-2xl text-left">
            <SearchBar size="hero" />
          </div>

          {/* Popular Searches */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Popular searches:</span>
            {POPULAR_SEARCH_KEYWORDS.slice(0, 8).map((kw) => {
              const match = searchCalculators(kw, { limit: 1 })[0];
              return (
                <Link
                  key={kw}
                  href={match ? match.route : `/search/?q=${encodeURIComponent(kw)}`}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-600"
                >
                  {kw}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <AdSlot placement="header" />

      {/* Recently Used & Saved Favorites (Client localStorage) */}
      <SavedCalculatorsSection />

      {/* Popular Calculators */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
              Popular Calculators
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Most-used calculators with step-by-step formulas, charts, and instant exports.
            </p>
          </div>
          <Link href="/categories/" className="hidden items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 sm:inline-flex dark:text-blue-400">
            All {ALL_CALCULATORS.length} tools <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {popular.map((calc) => (
            <CalculatorCard key={calc.id} calculator={calc} />
          ))}
        </div>
      </section>

      {/* All 14 Calculator Categories */}
      <section className="border-y border-slate-200/80 bg-white py-12 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                Browse All 14 Categories
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Organized by profession, academic field, and everyday decision.
              </p>
            </div>
            <Link href="/categories/" className="text-sm font-semibold text-blue-600 dark:text-blue-400">
              Full Directory →
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((cat) => {
              const count = getCalculatorsByCategory(cat.id).length;
              return (
                <Link
                  key={cat.id}
                  href={`/${cat.slug}/`}
                  className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition-all hover:border-blue-300 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                >
                  <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600 group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/60 dark:text-blue-400">
                    <CategoryIcon name={cat.iconName} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                      {cat.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-teal-700 dark:text-teal-400">
                      {count} calculators
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {cat.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Trending, Featured & Recently Added */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-3">
          <div>
            <div className="mb-4 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Trending Now</h2>
            </div>
            <div className="space-y-3">
              {trending.map((c) => (
                <CalculatorCard key={c.id} calculator={c} />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Featured Tools</h2>
            </div>
            <div className="space-y-3">
              {featured.map((c) => (
                <CalculatorCard key={c.id} calculator={c} />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-4 flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-500" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recently Added</h2>
            </div>
            <div className="space-y-3">
              {recentlyAdded.map((c) => (
                <CalculatorCard key={c.id} calculator={c} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Discovery: India & Regional Highlights */}
      <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Localized &amp; University Calculators
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Dedicated calculators for Indian university grading schemes, CTC/PF/GST rules, and multi-country payroll.
              </p>
            </div>
            <Link href="/education/" className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Explore Education &amp; Salary →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {indiaHighlights.map((c) => (
              <CalculatorCard key={c.id} calculator={c} />
            ))}
          </div>
        </div>
      </section>

      {/* Educational Value & Trust Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 md:grid-cols-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Verified Formulas</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Every calculator displays its formula, variable definitions, and step-by-step calculation breakdown with automated unit test coverage.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Globe2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Global &amp; Localized</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Switch currencies (USD, INR, GBP, EUR, CAD, AUD) and metric/imperial units cleanly without hidden assumptions.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Private &amp; Instant</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                No sign-up required. Export PDF/CSV reports, share pre-filled links, and save favorites directly in your browser.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Homepage FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <h2 className="text-center text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
          Frequently Asked Questions
        </h2>
        <div className="mt-6 space-y-3">
          {HOME_FAQS.map((faq, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{faq.question}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
