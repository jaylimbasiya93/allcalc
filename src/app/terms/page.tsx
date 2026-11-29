import type { Metadata } from 'next';
import { SITE_CONFIG } from '@/lib/config/site';

export const metadata: Metadata = {
  title: `Terms of Use | ${SITE_CONFIG.brandName}`,
  description: `Terms of Use and disclaimers for ${SITE_CONFIG.brandName} online calculators.`,
  alternates: { canonical: `${SITE_CONFIG.siteUrl}/terms/` },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Terms of Use</h1>
      <p className="mt-2 text-xs text-slate-500">Last updated: November 28, 2026</p>

      <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">1. Informational Purpose Only</h2>
          <p className="mt-1.5">
            All calculators and educational content on {SITE_CONFIG.brandName} are provided &ldquo;as is&rdquo; for informational and educational estimation purposes. They do not constitute financial, tax, legal, engineering, or medical advice.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">2. Regional &amp; Institutional Variations</h2>
          <p className="mt-1.5">
            Tax slabs, university CGPA/SGPA conversion ordinances, lending fees, and land unit definitions vary across jurisdictions and change periodically. Always verify official figures with your university registrar, tax advisor, lender, or licensed professional before making final decisions.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">3. Limitation of Liability</h2>
          <p className="mt-1.5">
            {SITE_CONFIG.brandName} is not liable for any direct or indirect damages arising from reliance on calculator outputs.
          </p>
        </section>
      </div>
    </div>
  );
}
