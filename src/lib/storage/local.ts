import type { CurrencyCode, CountryCode, UnitSystem } from '@/lib/types/calculator';

export interface HistoryEntry {
  id: string;
  calculatorId: string;
  calculatorName: string;
  route: string;
  primaryLabel: string;
  primaryFormatted: string;
  timestamp: number;
}

const KEYS = {
  RECENT: 'calqube_recent_v1',
  FAVORITES: 'calqube_favorites_v1',
  HISTORY: 'calqube_history_v1',
  THEME: 'calqube_theme_v1',
  PREFS: 'calqube_prefs_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRecentIds(): string[] {
  return safeRead<string[]>(KEYS.RECENT, []);
}

export function pushRecentId(id: string): string[] {
  const list = getRecentIds().filter((x) => x !== id);
  const next = [id, ...list].slice(0, 12);
  safeWrite(KEYS.RECENT, next);
  return next;
}

export function getFavoriteIds(): string[] {
  return safeRead<string[]>(KEYS.FAVORITES, []);
}

export function toggleFavoriteId(id: string): string[] {
  const current = getFavoriteIds();
  const next = current.includes(id) ? current.filter((x) => x !== id) : [id, ...current];
  safeWrite(KEYS.FAVORITES, next);
  return next;
}

export function getHistory(): HistoryEntry[] {
  return safeRead<HistoryEntry[]>(KEYS.HISTORY, []);
}

export function pushHistory(entry: Omit<HistoryEntry, 'id' | 'timestamp'>): HistoryEntry[] {
  const current = getHistory();
  const nextItem: HistoryEntry = {
    ...entry,
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  const next = [nextItem, ...current].slice(0, 30);
  safeWrite(KEYS.HISTORY, next);
  return next;
}

export function clearHistory(calculatorId?: string): HistoryEntry[] {
  if (!calculatorId) {
    safeWrite(KEYS.HISTORY, []);
    return [];
  }
  const next = getHistory().filter((h) => h.calculatorId !== calculatorId);
  safeWrite(KEYS.HISTORY, next);
  return next;
}

export interface UserPrefs {
  currency: CurrencyCode;
  country: CountryCode;
  unitSystem: UnitSystem;
}

export function getUserPrefs(): UserPrefs {
  return safeRead<UserPrefs>(KEYS.PREFS, {
    currency: 'USD',
    country: 'GLOBAL',
    unitSystem: 'metric',
  });
}

export function saveUserPrefs(prefs: Partial<UserPrefs>): UserPrefs {
  const next = { ...getUserPrefs(), ...prefs };
  safeWrite(KEYS.PREFS, next);
  return next;
}
