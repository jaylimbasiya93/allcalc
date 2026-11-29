import type { Metadata } from 'next';
import { SITE_CONFIG } from '@/lib/config/site';

export const metadata: Metadata = {
  title: `Contact ${SITE_CONFIG.brandName}`,
  description: `Contact ${SITE_CONFIG.brandName} to report a formula correction, suggest a new calculator, or request localized rules.`,
  alternates: { canonical: `${SITE_CONFIG.siteUrl}/contact/` },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
        Contact &amp; Feedback
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        Have a suggestion for a new calculator, noticed a regional university ordinance update, or spotted an edge case? Reach out to our team.
      </p>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Direct Contact</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Email:{' '}
          <a href={`mailto:${SITE_CONFIG.supportEmail}`} className="font-semibold text-blue-600 hover:underline dark:text-blue-400">
            {SITE_CONFIG.supportEmail}
          </a>
        </p>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          When reporting a university grading or tax update, please include a link to the official registrar circular or government notification so our reviewers can verify and update the formula documentation.
        </p>
      </div>
    </div>
  );
}
