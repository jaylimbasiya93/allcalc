import { SITE_CONFIG } from '@/lib/config/site';

interface AdSlotProps {
  placement: 'header' | 'in-content' | 'sidebar' | 'bottom';
  className?: string;
}

/**
 * AdSense-ready container. Remains completely unrendered until NEXT_PUBLIC_ADS_ENABLED=true
 * and a valid AdSense publisher ID is configured, preventing intrusive placeholders.
 */
export function AdSlot({ placement, className = '' }: AdSlotProps) {
  if (!SITE_CONFIG.adsEnabled || !SITE_CONFIG.adsenseClientId) {
    return null;
  }

  const sizeClass =
    placement === 'sidebar'
      ? 'min-h-[250px] w-full'
      : placement === 'header'
      ? 'min-h-[90px] w-full max-w-[728px] mx-auto'
      : 'min-h-[90px] w-full';

  return (
    <aside
      aria-label={`Advertisement (${placement})`}
      data-ad-placement={placement}
      className={`no-print my-4 flex items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900/40 ${sizeClass} ${className}`}
    >
      <ins
        className="adsbygoogle block w-full"
        data-ad-client={SITE_CONFIG.adsenseClientId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
