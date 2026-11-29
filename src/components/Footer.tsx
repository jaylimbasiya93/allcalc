import Link from 'next/link';
import { CATEGORIES } from '@/lib/config/categories';
import { SITE_CONFIG } from '@/lib/config/site';
import { ALL_CALCULATORS } from '@/lib/registry';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  return (
    <footer className="no-print mt-16 border-t border-slate-200 bg-white pb-20 pt-12 dark:border-slate-800 dark:bg-slate-950 md:pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <BrandLogo showTagline />
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {SITE_CONFIG.brandName} provides {ALL_CALCULATORS.length}+ fast, accurate, and privacy-respecting online calculators for students, professionals, businesses, and everyday decisions worldwide.
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Calculator Categories
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/${cat.slug}/`}
                    className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Platform &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/categories/" className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400">
                  Browse All Categories
                </Link>
              </li>
              <li>
                <Link href="/about/" className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400">
                  About {SITE_CONFIG.brandName}
                </Link>
              </li>
              <li>
                <Link href="/contact/" className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400">
                  Contact &amp; Feedback
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy/" className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms/" className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400">
                  Terms of Use
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {SITE_CONFIG.brandName}. {SITE_CONFIG.tagline}
          </p>
          <p>
            All calculations execute locally in your browser. Verify critical financial, medical, or legal outputs independently.
          </p>
        </div>
      </div>
    </footer>
  );
}
