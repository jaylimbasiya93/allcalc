import type { Metadata } from 'next';
import Script from 'next/script';
import { Footer } from '@/components/Footer';
import { HilltopAd } from '@/components/HilltopAd';
import { Navbar } from '@/components/Navbar';
import { SITE_CONFIG } from '@/lib/config/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  title: {
    default: `${SITE_CONFIG.brandName} — ${SITE_CONFIG.tagline}`,
    template: '%s',
  },
  description: SITE_CONFIG.description,
  openGraph: {
    type: 'website',
    siteName: SITE_CONFIG.brandName,
    title: `${SITE_CONFIG.brandName} — ${SITE_CONFIG.tagline}`,
    description: SITE_CONFIG.description,
    url: SITE_CONFIG.siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_CONFIG.brandName} — ${SITE_CONFIG.tagline}`,
    description: SITE_CONFIG.description,
  },
  verification: SITE_CONFIG.gscVerification
    ? { google: SITE_CONFIG.gscVerification }
    : undefined,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const orgLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_CONFIG.brandName,
    url: SITE_CONFIG.siteUrl,
    logo: `${SITE_CONFIG.siteUrl}/icon.svg`,
    email: SITE_CONFIG.supportEmail,
    description: SITE_CONFIG.description,
  };

  return (
    <html lang="en" suppressHydrationWarning>
      
      <head>
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-KDPBSCL2"></script>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }}
        />

        {SITE_CONFIG.gaMeasurementId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${SITE_CONFIG.gaMeasurementId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${SITE_CONFIG.gaMeasurementId}', { anonymize_ip: true });
              `}
            </Script>
          </>
        )}

        <Navbar />
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 lg:flex-row lg:items-start lg:pr-6">
          <main className="min-h-[75vh] min-w-0 flex-1">{children}</main>
          <div className="no-print w-full shrink-0 px-4 lg:sticky lg:top-20 lg:w-[300px] lg:px-0 lg:py-6">
            <HilltopAd
              zoneId="7687297"
              variant="sidebar"
              src="//juvenilechoice.com/b.X/VLsrd/GQl/0BYiWJcp/-e/m-9YuKZCUilJkqPQTZcf2DOKDrcMyvOwThcRtSN/zvY/4/NIzpMlwqM/QS"
            />
          </div>
        </div>
        <div className="no-print mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <HilltopAd
            zoneId="7687321"
            variant="bottom"
            src="//juvenilechoice.com/b.XGV/szdGGHlA0tYTW_cS/leHmc9/uCZ_UIlJkfP/TYcG2tO/DEcpzrMIjBETtmNnz/Yp4ANazCMoybNuQL"
          />
        </div>
        <Footer />
      </body>
    </html>
  );
}
