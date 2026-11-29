# Calqube — Global All-in-One Calculator Platform

**Tagline:** Every calculation. One place.

Calqube is a production-ready Next.js App Router platform hosting **513+ verified calculators** across **14 categories**, including dedicated localized calculators for India (university grading schemes, CTC/PF/HRA/Gratuity, GST, regional land units) and multi-country payroll/tax baselines (IN, US, UK, CA, AU).

---

## Key Features

- **513+ Individual Calculator Pages** with dedicated SEO routes (`/<category>/<slug>/`), unique metadata, canonical URLs, BreadcrumbList, WebApplication, and FAQPage JSON-LD.
- **Zero Placeholder Logic**: Every calculator executes real validated formulas (`Decimal.js`, `date-fns`, safe recursive-descent math parser) with step-by-step explanations.
- **Interactive Workspace**: Instant live updates, scenario A/B comparison, Recharts visualizations, amortization/breakdown tables, PDF export (`jsPDF`), CSV export, print stylesheet, shareable URLs, local history, and saved favorites.
- **Typo-Tolerant Global Search**: Supports keywords, categories, synonyms, and keyboard navigation.
- **AdSense & Analytics Ready**: Configurable `AdSlot` components (disabled until `NEXT_PUBLIC_ADS_ENABLED=true`) and privacy-safe GA4 tracking.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router, Static Site Generation)
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS + Inter font + Lucide icons + Light/Dark mode
- **Math & Dates**: `decimal.js`, `date-fns`, custom safe expression parser
- **Charts & Exports**: `recharts`, `jspdf`
- **Testing**: Vitest

---

## Local Development

```bash
pnpm install
pnpm test        # Run automated Vitest suite across all 513+ calculators
pnpm typecheck   # TypeScript verification
pnpm build       # Production Next.js build (generates all static routes & sitemap)
pnpm start       # Start production server
```

---

## Vercel Deployment Instructions

1. Push this repository to GitHub (never commit `.env` or secrets).
2. Import the project in **Vercel** (`New Project`).
3. Configure Environment Variables (see `.env.example`):
   - `NEXT_PUBLIC_SITE_URL=https://calqube.site`
   - `NEXT_PUBLIC_BRAND_NAME=Calqube`
   - `NEXT_PUBLIC_BRAND_TAGLINE=Every calculation. One place.`
   - Optional: `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GSC_VERIFICATION`, `NEXT_PUBLIC_ADS_ENABLED`, `NEXT_PUBLIC_ADSENSE_CLIENT_ID`, `EXCHANGE_RATE_API_KEY`.
4. Deploy. Vercel builds all category pages, 513+ calculator pages, `/sitemap.xml`, and `/robots.txt` automatically.
5. Add your custom domain (`calqube.site`) in Vercel Project Settings → Domains and submit `https://calqube.site/sitemap.xml` in **Google Search Console**.
