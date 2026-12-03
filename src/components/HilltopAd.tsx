'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

interface HilltopAdProps {
  src: string;
  zoneId: string;
  variant?: 'sidebar' | 'bottom';
  className?: string;
}

type HilltopScriptElement = HTMLScriptElement & {
  settings?: Record<string, unknown>;
};

export function HilltopAd({ src, zoneId, variant = 'sidebar', className = '' }: HilltopAdProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';

    const script = document.createElement('script') as HilltopScriptElement;
    script.settings = {};
    script.src = src;
    script.async = true;
    script.referrerPolicy = 'no-referrer-when-downgrade';
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
    };
  }, [src, pathname]);

  const sizeClass =
    variant === 'sidebar'
      ? 'min-h-[250px] w-full'
      : 'min-h-[90px] w-full';

  return (
    <aside
      aria-label={`Advertisement (zone ${zoneId})`}
      data-ad-zone={zoneId}
      className={`no-print flex items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white/70 p-2 dark:border-slate-800 dark:bg-slate-900/50 ${sizeClass} ${className}`}
    >
      <div ref={containerRef} className="flex w-full items-center justify-center" />
    </aside>
  );
}
