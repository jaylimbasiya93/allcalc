import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { CATEGORY_MAP } from '@/lib/config/categories';
import type { CalculatorDefinition } from '@/lib/types/calculator';

interface CalculatorCardProps {
  calculator: CalculatorDefinition;
  showCategory?: boolean;
}

export function CalculatorCard({ calculator, showCategory = true }: CalculatorCardProps) {
  const cat = CATEGORY_MAP[calculator.category];
  return (
    <Link
      href={calculator.route}
      className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
            {calculator.name}
          </h3>
          <ArrowUpRight
            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-600"
            aria-hidden="true"
          />
        </div>
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {calculator.shortDescription}
        </p>
      </div>
      {showCategory && cat && (
        <div className="mt-3 flex items-center gap-1.5">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {cat.name}
          </span>
          {calculator.tags?.includes('india') && (
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              India
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
