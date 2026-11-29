import type { CurrencyCode } from '@/lib/types/calculator';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  decimals: number;
  /** Indicative reference rate relative to 1 USD when live API is unavailable. Always labeled as indicative/manual. */
  fallbackRatePerUsd: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    locale: 'en-US',
    decimals: 2,
    fallbackRatePerUsd: 1,
  },
  INR: {
    code: 'INR',
    symbol: '₹',
    name: 'Indian Rupee',
    locale: 'en-IN',
    decimals: 2,
    fallbackRatePerUsd: 84.5,
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    locale: 'en-GB',
    decimals: 2,
    fallbackRatePerUsd: 0.79,
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Euro',
    locale: 'en-IE',
    decimals: 2,
    fallbackRatePerUsd: 0.94,
  },
  CAD: {
    code: 'CAD',
    symbol: 'C$',
    name: 'Canadian Dollar',
    locale: 'en-CA',
    decimals: 2,
    fallbackRatePerUsd: 1.4,
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    name: 'Australian Dollar',
    locale: 'en-AU',
    decimals: 2,
    fallbackRatePerUsd: 1.54,
  },
  JPY: {
    code: 'JPY',
    symbol: '¥',
    name: 'Japanese Yen',
    locale: 'ja-JP',
    decimals: 0,
    fallbackRatePerUsd: 152,
  },
  SGD: {
    code: 'SGD',
    symbol: 'S$',
    name: 'Singapore Dollar',
    locale: 'en-SG',
    decimals: 2,
    fallbackRatePerUsd: 1.34,
  },
  AED: {
    code: 'AED',
    symbol: 'AED ',
    name: 'UAE Dirham',
    locale: 'en-AE',
    decimals: 2,
    fallbackRatePerUsd: 3.6725,
  },
  CHF: {
    code: 'CHF',
    symbol: 'CHF ',
    name: 'Swiss Franc',
    locale: 'de-CH',
    decimals: 2,
    fallbackRatePerUsd: 0.88,
  },
};

export const CURRENCY_LIST = Object.values(CURRENCIES);

export function formatCurrency(
  amount: number,
  currencyCode: CurrencyCode = 'USD',
  precision?: number
): string {
  const cfg = CURRENCIES[currencyCode] ?? CURRENCIES.USD;
  if (!Number.isFinite(amount)) return '—';
  const maxFrac = precision !== undefined ? Math.min(Math.max(precision, 0), 6) : cfg.decimals;
  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.code,
      minimumFractionDigits: Math.min(cfg.decimals, maxFrac),
      maximumFractionDigits: maxFrac,
    }).format(amount);
  } catch {
    return `${cfg.symbol}${amount.toFixed(maxFrac)}`;
  }
}

export function formatNumber(value: number, precision = 2): string {
  if (!Number.isFinite(value)) return '—';
  const safePrecision = Math.min(Math.max(precision, 0), 10);
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: safePrecision,
  }).format(value);
}
