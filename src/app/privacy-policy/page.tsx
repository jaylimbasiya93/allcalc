import type { Metadata } from 'next';
import { SITE_CONFIG } from '@/lib/config/site';

export const metadata: Metadata = {
  title: `Privacy Policy | ${SITE_CONFIG.brandName}`,
  description: `Privacy policy for ${SITE_CONFIG.brandName}. All calculator inputs execute locally in your browser without registration.`,
  alternates: { canonical: `${SITE_CONFIG.siteUrl}/privacy-policy/` },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
      <p className="mt-2 text-xs text-slate-500">Last updated: November 28, 2026</p>

      <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">1. Client-Side Calculation Processing</h2>
          <p className="mt-1.5">
            All mathematical, financial, educational, health, and technical calculations on {SITE_CONFIG.brandName} run locally inside your browser. We do not require user accounts and do not transmit your sensitive calculator inputs (such as salaries, health measurements, or loan balances) to our servers or analytics tools.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">2. Local Browser Storage</h2>
          <p className="mt-1.5">
            Features like Recently Used Calculators, Saved Favorites, Theme Preference, and Calculation History use your browser’s <code>localStorage</code>. You can clear this data anytime from the history drawer or your browser settings.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">3. Analytics &amp; Future Advertising</h2>
          <p className="mt-1.5">
            When enabled, aggregate page-view and interaction metrics (such as copy/export button clicks, without personal input values) may be measured via Google Analytics 4. If advertising partners (such as Google AdSense) are enabled in the future, standard cookie consent and ad personalization disclosures will apply.
          </p>
        </section>
      </div>
    </div>
  );
}
