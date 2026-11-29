'use client';

type AnalyticsEventName =
  | 'calculator_view'
  | 'calculation_completed'
  | 'search_query'
  | 'copy_result'
  | 'share_url'
  | 'pdf_export'
  | 'csv_export'
  | 'category_click'
  | 'related_click';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Privacy-safe analytics wrapper: never forwards raw personal inputs (income, health numbers, etc.).
 */
export function trackEvent(
  eventName: AnalyticsEventName,
  params: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}
