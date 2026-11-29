import { CATEGORY_MAP } from '@/lib/config/categories';
import type { CalculatorDefinition, CategoryId } from '@/lib/types/calculator';
import { EDUCATION_CALCULATORS } from './categories/education';
import { FINANCE_CALCULATORS } from './categories/finance';
import { LOANS_CALCULATORS } from './categories/loans';
import { BUSINESS_CALCULATORS } from './categories/business';
import { SALARY_CALCULATORS } from './categories/salary';
import { HEALTH_CALCULATORS } from './categories/health';
import { DAILY_LIFE_CALCULATORS } from './categories/daily-life';
import { CONSTRUCTION_CALCULATORS } from './categories/construction';
import { SHOPPING_CALCULATORS } from './categories/shopping';
import { TRAVEL_CALCULATORS } from './categories/travel';
import { TECHNOLOGY_CALCULATORS } from './categories/technology';
import { MATH_CALCULATORS } from './categories/math';
import { DATE_TIME_CALCULATORS } from './categories/date-time';
import { AGRICULTURE_CALCULATORS } from './categories/agriculture';

export const ALL_CALCULATORS: CalculatorDefinition[] = [
  ...EDUCATION_CALCULATORS,
  ...FINANCE_CALCULATORS,
  ...LOANS_CALCULATORS,
  ...BUSINESS_CALCULATORS,
  ...SALARY_CALCULATORS,
  ...HEALTH_CALCULATORS,
  ...DAILY_LIFE_CALCULATORS,
  ...CONSTRUCTION_CALCULATORS,
  ...SHOPPING_CALCULATORS,
  ...TRAVEL_CALCULATORS,
  ...TECHNOLOGY_CALCULATORS,
  ...MATH_CALCULATORS,
  ...DATE_TIME_CALCULATORS,
  ...AGRICULTURE_CALCULATORS,
];

export const CALCULATOR_BY_ID: Record<string, CalculatorDefinition> = Object.fromEntries(
  ALL_CALCULATORS.map((c) => [c.id, c])
);

export const CALCULATOR_BY_SLUG: Record<string, CalculatorDefinition> = Object.fromEntries(
  ALL_CALCULATORS.map((c) => [`${c.category}/${c.slug}`, c])
);

export function getCalculatorByRoute(category: string, slug: string): CalculatorDefinition | undefined {
  return CALCULATOR_BY_SLUG[`${category}/${slug}`];
}

export function getCalculatorsByCategory(category: CategoryId): CalculatorDefinition[] {
  return ALL_CALCULATORS.filter((c) => c.category === category);
}

export function getRelatedCalculators(calc: CalculatorDefinition, limit = 6): CalculatorDefinition[] {
  const picked: CalculatorDefinition[] = [];
  const seen = new Set<string>([calc.id]);

  for (const relId of calc.relatedIds) {
    const found = CALCULATOR_BY_ID[relId];
    if (found && !seen.has(found.id)) {
      picked.push(found);
      seen.add(found.id);
    }
    if (picked.length >= limit) return picked;
  }

  // Fallback to same category
  for (const c of ALL_CALCULATORS) {
    if (c.category === calc.category && !seen.has(c.id)) {
      picked.push(c);
      seen.add(c.id);
    }
    if (picked.length >= limit) break;
  }

  return picked;
}

export function getTaggedCalculators(tag: 'popular' | 'trending' | 'featured' | 'india', limit = 12): CalculatorDefinition[] {
  return ALL_CALCULATORS.filter((c) => c.tags?.includes(tag)).slice(0, limit);
}

/** Lightweight bounded Levenshtein edit distance for typo-tolerant search */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

const SYNONYM_MAP: Record<string, string[]> = {
  percent: ['percentage', 'pct', '%'],
  interest: ['sip', 'fd', 'rd', 'compound', 'emi'],
  loan: ['emi', 'mortgage', 'debt', 'repayment'],
  house: ['home', 'mortgage', 'paint', 'renovation', 'tile', 'flooring'],
  salary: ['ctc', 'in-hand', 'wage', 'pay', 'income', 'take-home'],
  tax: ['gst', 'vat', 'sales tax', 'payroll', 'hra'],
  weight: ['bmi', 'bmr', 'tdee', 'calorie', 'fat'],
  college: ['cgpa', 'sgpa', 'gpa', 'gtu', 'vnsgu', 'vtu', 'anna', 'mumbai', 'pune', 'attendance'],
  coding: ['binary', 'hex', 'subnet', 'cidr', 'unix', 'bandwidth'],
  land: ['acre', 'hectare', 'bigha', 'sq ft', 'square feet'],
};

export function searchCalculators(
  query: string,
  options?: { category?: CategoryId; limit?: number }
): CalculatorDefinition[] {
  const q = query.trim().toLowerCase();
  const limit = options?.limit ?? 20;
  const pool = options?.category
    ? ALL_CALCULATORS.filter((c) => c.category === options.category)
    : ALL_CALCULATORS;

  if (!q) return pool.slice(0, limit);

  const tokens = q.split(/\s+/).filter(Boolean);
  const expandedTokens = new Set<string>(tokens);
  for (const t of tokens) {
    if (SYNONYM_MAP[t]) {
      SYNONYM_MAP[t].forEach((syn) => expandedTokens.add(syn));
    }
  }

  const scored = pool
    .map((calc) => {
      const nameL = calc.name.toLowerCase();
      const catNameL = (CATEGORY_MAP[calc.category]?.name || '').toLowerCase();
      const descL = calc.shortDescription.toLowerCase();
      const kwL = [calc.mainKeyword, ...calc.secondaryKeywords, ...calc.synonyms]
        .join(' ')
        .toLowerCase();
      const words = nameL.split(/\s+/);

      let score = 0;
      if (nameL === q) score += 100;
      else if (nameL.startsWith(q)) score += 70;
      else if (nameL.includes(q)) score += 50;

      if (kwL.includes(q)) score += 35;
      if (catNameL.includes(q)) score += 20;
      if (descL.includes(q)) score += 15;

      for (const tok of expandedTokens) {
        if (nameL.includes(tok)) score += 22;
        else if (kwL.includes(tok)) score += 14;
        else if (descL.includes(tok)) score += 8;
        else if (catNameL.includes(tok)) score += 6;
        else if (tok.length >= 4) {
          // Typo tolerance against title words
          const minEd = Math.min(...words.map((w) => editDistance(tok, w)));
          if (minEd === 1) score += 12;
          else if (minEd === 2 && tok.length >= 6) score += 5;
        }
      }

      if (calc.tags?.includes('popular')) score += 3;
      return { calc, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((x) => x.calc);
}
