import type { MetadataRoute } from 'next';
import { CATEGORIES } from '@/lib/config/categories';
import { SITE_CONFIG } from '@/lib/config/site';
import { ALL_CALCULATORS } from '@/lib/registry';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE_CONFIG.siteUrl;
  const now = new Date('2026-11-29');

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${base}/categories/`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/about/`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${base}/contact/`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${base}/privacy-policy/`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/terms/`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.map((c) => ({
    url: `${base}/${c.slug}/`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  const calculatorPages: MetadataRoute.Sitemap = ALL_CALCULATORS.map((calc) => ({
    url: `${base}${calc.route}`,
    lastModified: new Date(calc.lastReviewed),
    changeFrequency: 'monthly',
    priority: calc.tags?.includes('popular') ? 0.9 : 0.8,
  }));

  return [...staticPages, ...categoryPages, ...calculatorPages];
}
