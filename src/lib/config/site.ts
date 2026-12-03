export const SITE_CONFIG = {
  brandName: process.env.NEXT_PUBLIC_BRAND_NAME || 'Calqube',
  tagline: process.env.NEXT_PUBLIC_BRAND_TAGLINE || 'Every calculation. One place.',
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'https://calqube.site').replace(/\/$/, ''),
  description:
    'Free online calculators for education, personal finance, loans, business, salary, health, construction, travel, technology, mathematics, date & time, and agriculture.',
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@calqube.site',
  defaultLocale: 'en',
  supportedFutureLocales: ['en', 'hi', 'es', 'de', 'fr', 'pt'] as const,
  adsEnabled: process.env.NEXT_PUBLIC_ADS_ENABLED === 'true',
  adsenseClientId: process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || '',
  gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '',
  gscVerification: process.env.NEXT_PUBLIC_GSC_VERIFICATION || '',
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN || '',
} as const;

export const POPULAR_SEARCH_KEYWORDS = [
  'Percentage Calculator',
  'CGPA to Percentage',
  'SIP Calculator',
  'EMI Calculator',
  'BMI Calculator',
  'Age Calculator',
  'GST Calculator',
  'Compound Interest',
  'CTC to In-hand Salary',
  'Paint Calculator',
  'Subnet Calculator',
  'Scientific Calculator',
  'GTU CPI to Percentage',
  'VNSGU CGPA to Percentage',
] as const;
