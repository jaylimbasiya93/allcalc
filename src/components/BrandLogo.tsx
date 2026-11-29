import { SITE_CONFIG } from '@/lib/config/site';

interface BrandLogoProps {
  className?: string;
  showTagline?: boolean;
}

export function BrandLogo({ className = '', showTagline = false }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-sm"
      >
        {/* Isometric Calqube Mark */}
        <path
          d="M18 3.5L30.5 10.7L18 17.9L5.5 10.7L18 3.5Z"
          fill="#38BDF8"
          stroke="#38BDF8"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M5.5 10.7L18 17.9V32.5L5.5 25.3V10.7Z"
          fill="#2563EB"
          stroke="#2563EB"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M18 17.9L30.5 10.7V25.3L18 32.5V17.9Z"
          fill="#0D9488"
          stroke="#0D9488"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Crisp inner facet highlights */}
        <path
          d="M5.5 10.7L18 17.9L30.5 10.7M18 17.9V32.5"
          stroke="white"
          strokeOpacity="0.35"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Isometric + on top face */}
        <path
          d="M15.2 9.1L20.8 12.3M15.2 12.3L20.8 9.1"
          stroke="white"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Isometric - on left face */}
        <path
          d="M9.2 20.1L14.3 23.1"
          stroke="white"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Isometric = on right face */}
        <path
          d="M21.7 21.3L26.8 18.3M21.7 24.9L26.8 21.9"
          stroke="#CCFBF1"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          {SITE_CONFIG.brandName === 'Calqube' ? (
            <>
              Cal<span className="text-blue-600 dark:text-blue-400">qube</span>
            </>
          ) : (
            SITE_CONFIG.brandName
          )}
        </span>
        {showTagline && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {SITE_CONFIG.tagline}
          </span>
        )}
      </span>
    </span>
  );
}
