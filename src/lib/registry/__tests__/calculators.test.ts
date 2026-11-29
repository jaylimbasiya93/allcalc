import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '@/lib/config/categories';
import { runCalculation } from '@/lib/engines';
import { ALL_CALCULATORS, getRelatedCalculators, searchCalculators } from '@/lib/registry';
import type { CalculationContext } from '@/lib/types/calculator';

const DEFAULT_CTX: CalculationContext = {
  currency: 'USD',
  country: 'GLOBAL',
  unitSystem: 'metric',
  precision: 2,
};

describe('Calqube Registry Integrity', () => {
  it('contains at least 500 calculators across all 14 categories', () => {
    expect(CATEGORIES.length).toBe(14);
    expect(ALL_CALCULATORS.length).toBeGreaterThanOrEqual(500);

    for (const cat of CATEGORIES) {
      const catCalcs = ALL_CALCULATORS.filter((c) => c.category === cat.id);
      expect(catCalcs.length).toBeGreaterThan(0);
    }
  });

  it('has unique IDs, unique routes, unique SEO titles, and unique meta descriptions', () => {
    const ids = new Set<string>();
    const routes = new Set<string>();
    const seoTitles = new Set<string>();
    const metaDescs = new Set<string>();

    for (const calc of ALL_CALCULATORS) {
      expect(ids.has(calc.id), `Duplicate ID: ${calc.id}`).toBe(false);
      ids.add(calc.id);

      expect(routes.has(calc.route), `Duplicate route: ${calc.route}`).toBe(false);
      routes.add(calc.route);

      expect(seoTitles.has(calc.seoTitle), `Duplicate seoTitle: ${calc.seoTitle}`).toBe(false);
      seoTitles.add(calc.seoTitle);

      expect(metaDescs.has(calc.metaDescription), `Duplicate metaDescription: ${calc.metaDescription}`).toBe(false);
      metaDescs.add(calc.metaDescription);
    }
  });

  it('supports search with keywords, synonyms, and typo tolerance', () => {
    expect(searchCalculators('cgpa').length).toBeGreaterThan(0);
    expect(searchCalculators('percntage')[0]?.id).toContain('percentage');
    expect(searchCalculators('vnsgu').some((c) => c.id === 'vnsgu-cgpa-to-percentage-calculator')).toBe(true);
    expect(searchCalculators('gtu').some((c) => c.id === 'gtu-cpi-to-percentage-calculator')).toBe(true);
  });

  it('resolves contextual related calculators for every entry', () => {
    for (const calc of ALL_CALCULATORS) {
      const rel = getRelatedCalculators(calc, 4);
      expect(rel.length).toBeGreaterThan(0);
      expect(rel.every((r) => r.id !== calc.id)).toBe(true);
    }
  });
});

describe('All 500+ Calculator Engines & Test Cases', () => {
  for (const calc of ALL_CALCULATORS) {
    describe(`[${calc.category}] ${calc.name} (${calc.id})`, () => {
      it('executes cleanly with default inputs', () => {
        const defaults = Object.fromEntries(calc.inputs.map((f) => [f.key, f.defaultValue]));
        const out = runCalculation(calc, defaults, {
          ...DEFAULT_CTX,
          precision: calc.defaultPrecision ?? 2,
        });
        expect(out.primary).toBeDefined();
        expect(out.primary.formatted).toBeTruthy();
        expect(out.steps.length).toBeGreaterThan(0);
      });

      for (const tc of calc.testCases) {
        it(tc.name, () => {
          const ctx: CalculationContext = {
            ...DEFAULT_CTX,
            precision: calc.defaultPrecision ?? 2,
            ...tc.context,
          };

          if (tc.expectError) {
            expect(() => runCalculation(calc, tc.inputs, ctx)).toThrow();
            return;
          }

          const out = runCalculation(calc, tc.inputs, ctx);
          expect(out.primary.formatted).toBeTruthy();

          if (tc.expectedPrimary !== undefined) {
            if (typeof tc.expectedPrimary === 'number') {
              const actual = Number(out.primary.value);
              const tol = tc.tolerance ?? 0.01;
              expect(Math.abs(actual - tc.expectedPrimary)).toBeLessThanOrEqual(tol);
            } else {
              const matched =
                String(out.primary.value).includes(tc.expectedPrimary) ||
                String(out.primary.formatted).includes(tc.expectedPrimary);
              expect(
                matched,
                `Expected "${out.primary.value}" or "${out.primary.formatted}" to contain "${tc.expectedPrimary}"`
              ).toBe(true);
            }
          }
        });
      }
    });
  }
});
