'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search, X } from 'lucide-react';
import { CATEGORY_MAP } from '@/lib/config/categories';
import { searchCalculators } from '@/lib/registry';
import { trackEvent } from '@/lib/analytics/track';
import type { CategoryId } from '@/lib/types/calculator';

interface SearchBarProps {
  placeholder?: string;
  size?: 'hero' | 'compact';
  categoryFilter?: CategoryId;
  autoFocus?: boolean;
  onSelect?: () => void;
}

export function SearchBar({
  placeholder = 'Search 500+ calculators (e.g. CGPA, SIP, EMI, BMI, Paint, Subnet)...',
  size = 'hero',
  categoryFilter,
  autoFocus = false,
  onSelect,
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchCalculators(query, { category: categoryFilter, limit: 8 });
  }, [query, categoryFilter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navigateTo = (route: string, id: string) => {
    trackEvent('search_query', { query_length: query.trim().length, selected_calculator: id });
    setOpen(false);
    setQuery('');
    onSelect?.();
    router.push(route);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[activeIndex]) {
        navigateTo(results[activeIndex].route, results[activeIndex].id);
      } else if (query.trim()) {
        setOpen(false);
        onSelect?.();
        router.push(`/search/?q=${encodeURIComponent(query.trim())}`);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const isHero = size === 'hero';

  return (
    <div ref={wrapperRef} className="relative w-full">
      <div
        className={`flex items-center rounded-2xl border bg-white transition-shadow dark:bg-slate-900 ${
          isHero
            ? 'border-slate-200 px-4 py-3 shadow-lg shadow-slate-200/60 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/15 dark:border-slate-700 dark:shadow-none'
            : 'border-slate-200 px-3 py-1.5 text-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 dark:border-slate-700'
        }`}
      >
        <Search className={`${isHero ? 'h-5 w-5' : 'h-4 w-4'} shrink-0 text-slate-400`} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-autocomplete="list"
          aria-label="Search calculators"
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full bg-transparent px-3 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 ${
            isHero ? 'text-base sm:text-lg' : 'text-sm'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && query.trim().length > 0 && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {results.length > 0 ? (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {results.map((calc, idx) => {
                const cat = CATEGORY_MAP[calc.category];
                const active = idx === activeIndex;
                return (
                  <li key={calc.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateTo(calc.route, calc.id)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        active
                          ? 'bg-blue-50/90 dark:bg-blue-950/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                            {calc.name}
                          </span>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {cat?.name}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {calc.shortDescription}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
              <li className="bg-slate-50/80 dark:bg-slate-800/40">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push(`/search/?q=${encodeURIComponent(query.trim())}`);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  View all search results for &ldquo;{query.trim()}&rdquo;
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </li>
            </ul>
          ) : (
            <div className="p-5 text-center text-sm text-slate-500 dark:text-slate-400">
              No calculators matched &ldquo;{query}&rdquo;. Try keywords like percentage, SIP, EMI, BMI, or subnet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
