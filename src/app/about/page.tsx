import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE_CONFIG } from '@/lib/config/site';
import { ALL_CALCULATORS } from '@/lib/registry';

export const metadata: Metadata = {
  title: `About ${SITE_CONFIG.brandName} | ${SITE_CONFIG.tagline}`,
  description: `Learn how ${SITE_CONFIG.brandName} builds ${ALL_CALCULATORS.length}+ accurate, transparent, privacy-first online calculators across 14 categories.`,
  alternates: { canonical: `${SITE_CONFIG.siteUrl}/about/` },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
        About {SITE_CONFIG.brandName}
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
        {SITE_CONFIG.brandName} ({SITE_CONFIG.tagline}) is an all-in-one global calculation platform hosting {ALL_CALCULATORS.length}+ verified calculators across education, personal finance, loans, business, payroll, health, construction, travel, technology, mathematics, date &amp; time, and agriculture.
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Accuracy &amp; Transparency</h2>
          <p className="mt-2">
            Every calculator displays the underlying formula, variables, assumptions, and a step-by-step breakdown of your calculation. For region-dependent rules (such as Indian university CGPA schemes or country tax slabs), we document the effective baseline and provide configurable overrides where ordinances differ.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Privacy by Design</h2>
          <p className="mt-2">
            No user account or registration is required. All calculations execute locally inside your web browser, and optional favorites or calculation history remain in your browser’s local storage.
          </p>
        </section>
      </div>

      <div className="mt-8">
        <Link href="/categories/" className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
          Explore All Calculators
        </Link>
      </div>
    </div>
  );
}
