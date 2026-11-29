'use client';

import { useEffect, useState } from 'react';
import { Bookmark, Clock } from 'lucide-react';
import { CALCULATOR_BY_ID } from '@/lib/registry';
import { getFavoriteIds, getRecentIds } from '@/lib/storage/local';
import type { CalculatorDefinition } from '@/lib/types/calculator';
import { CalculatorCard } from './CalculatorCard';

export function SavedCalculatorsSection() {
  const [recent, setRecent] = useState<CalculatorDefinition[]>([]);
  const [favorites, setFavorites] = useState<CalculatorDefinition[]>([]);

  useEffect(() => {
    const rec = getRecentIds()
      .map((id) => CALCULATOR_BY_ID[id])
      .filter((c): c is CalculatorDefinition => Boolean(c))
      .slice(0, 4);
    const fav = getFavoriteIds()
      .map((id) => CALCULATOR_BY_ID[id])
      .filter((c): c is CalculatorDefinition => Boolean(c))
      .slice(0, 4);
    setRecent(rec);
    setFavorites(fav);
  }, []);

  if (recent.length === 0 && favorites.length === 0) return null;

  return (
    <section id="saved-calculators" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-2">
        {recent.length > 0 && (
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Recently Used Calculators
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {recent.map((c) => (
                <CalculatorCard key={c.id} calculator={c} />
              ))}
            </div>
          </div>
        )}

        {favorites.length > 0 && (
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-amber-500" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Your Saved Favorites
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {favorites.map((c) => (
                <CalculatorCard key={c.id} calculator={c} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
