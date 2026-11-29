import { NextResponse } from 'next/server';
import { CURRENCIES } from '@/lib/config/currencies';

export async function GET() {
  const apiKey = process.env.EXCHANGE_RATE_API_KEY;
  const fallbackRates = Object.fromEntries(
    Object.values(CURRENCIES).map((c) => [c.code, c.fallbackRatePerUsd])
  );

  if (!apiKey) {
    return NextResponse.json({
      base: 'USD',
      source: 'indicative-fallback',
      date: '2026-11-28',
      rates: fallbackRates,
    });
  }

  try {
    const res = await fetch(`https://v6.exchangerate-api.com/v6/${apiKey}/latest/USD`, {
      next: { revalidate: 21600 },
    });
    if (!res.ok) throw new Error('Upstream FX provider unavailable');
    const data = (await res.json()) as {
      conversion_rates?: Record<string, number>;
      time_last_update_utc?: string;
    };
    return NextResponse.json({
      base: 'USD',
      source: 'live-api',
      date: data.time_last_update_utc || new Date().toISOString(),
      rates: data.conversion_rates || fallbackRates,
    });
  } catch {
    return NextResponse.json({
      base: 'USD',
      source: 'indicative-fallback',
      date: '2026-11-28',
      rates: fallbackRates,
    });
  }
}
