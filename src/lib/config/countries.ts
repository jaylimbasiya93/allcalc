import type { CountryCode, CurrencyCode, UnitSystem } from '@/lib/types/calculator';

export interface TaxSlab {
  upTo: number; // Infinity for top bracket
  rate: number; // percentage e.g. 10 for 10%
}

export interface CountryConfig {
  code: CountryCode;
  name: string;
  currency: CurrencyCode;
  defaultUnitSystem: UnitSystem;
  fiscalYearLabel: string;
  standardDeduction: number;
  payrollRatePercent: number;
  payrollLabel: string;
  defaultGstVatRate: number;
  taxLabel: string;
  taxSlabs: TaxSlab[];
  surchargeOrCessPercent: number;
  notes: string;
}

/**
 * Country tax and payroll reference configurations.
 * Clearly labeled as standard baseline estimates for planning purposes.
 */
export const COUNTRIES: Record<CountryCode, CountryConfig> = {
  GLOBAL: {
    code: 'GLOBAL',
    name: 'International (Default)',
    currency: 'USD',
    defaultUnitSystem: 'metric',
    fiscalYearLabel: 'Calendar Year',
    standardDeduction: 0,
    payrollRatePercent: 0,
    payrollLabel: 'Social / Payroll Contributions',
    defaultGstVatRate: 10,
    taxLabel: 'Tax',
    taxSlabs: [
      { upTo: 50000, rate: 15 },
      { upTo: 150000, rate: 25 },
      { upTo: Infinity, rate: 30 },
    ],
    surchargeOrCessPercent: 0,
    notes: 'Configurable international baseline; select your specific country for localized brackets.',
  },
  IN: {
    code: 'IN',
    name: 'India',
    currency: 'INR',
    defaultUnitSystem: 'metric',
    fiscalYearLabel: 'FY 2025-26 (AY 2026-27) New Regime',
    standardDeduction: 75000,
    payrollRatePercent: 12,
    payrollLabel: 'EPF (Employee 12% of Basic)',
    defaultGstVatRate: 18,
    taxLabel: 'GST',
    // India New Tax Regime slabs (Union Budget 2025-26 baseline)
    taxSlabs: [
      { upTo: 400000, rate: 0 },
      { upTo: 800000, rate: 5 },
      { upTo: 1200000, rate: 10 },
      { upTo: 1600000, rate: 15 },
      { upTo: 2000000, rate: 20 },
      { upTo: 2400000, rate: 25 },
      { upTo: Infinity, rate: 30 },
    ],
    surchargeOrCessPercent: 4, // 4% Health & Education Cess
    notes:
      'Uses India New Tax Regime baseline slabs with ₹75,000 standard deduction and 4% Health & Education Cess. Section 87A rebate, surcharge above ₹50L, and state professional tax can vary.',
  },
  US: {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    defaultUnitSystem: 'imperial',
    fiscalYearLabel: '2025 Federal Single Filer Baseline',
    standardDeduction: 15000,
    payrollRatePercent: 7.65,
    payrollLabel: 'FICA (6.2% Social Security + 1.45% Medicare)',
    defaultGstVatRate: 7,
    taxLabel: 'Sales Tax',
    taxSlabs: [
      { upTo: 11925, rate: 10 },
      { upTo: 48475, rate: 12 },
      { upTo: 103350, rate: 22 },
      { upTo: 197300, rate: 24 },
      { upTo: 250525, rate: 32 },
      { upTo: 626350, rate: 35 },
      { upTo: Infinity, rate: 37 },
    ],
    surchargeOrCessPercent: 0,
    notes:
      'Uses 2025 US Federal single-filer baseline brackets and 7.65% FICA estimate. State and local income taxes vary by state.',
  },
  GB: {
    code: 'GB',
    name: 'United Kingdom',
    currency: 'GBP',
    defaultUnitSystem: 'metric',
    fiscalYearLabel: '2024/25 England/Wales/NI Baseline',
    standardDeduction: 12570,
    payrollRatePercent: 8,
    payrollLabel: 'National Insurance (Class 1 Employee)',
    defaultGstVatRate: 20,
    taxLabel: 'VAT',
    taxSlabs: [
      { upTo: 37700, rate: 20 },
      { upTo: 112570, rate: 40 },
      { upTo: Infinity, rate: 45 },
    ],
    surchargeOrCessPercent: 0,
    notes:
      'Uses UK £12,570 Personal Allowance and England/Wales/NI income tax bands. Scottish bands and student loan deductions differ.',
  },
  CA: {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD',
    defaultUnitSystem: 'metric',
    fiscalYearLabel: '2025 Federal Baseline',
    standardDeduction: 16129,
    payrollRatePercent: 7.59,
    payrollLabel: 'CPP + EI Estimate',
    defaultGstVatRate: 13,
    taxLabel: 'GST/HST',
    taxSlabs: [
      { upTo: 57375, rate: 15 },
      { upTo: 114750, rate: 20.5 },
      { upTo: 177882, rate: 26 },
      { upTo: 253414, rate: 29 },
      { upTo: Infinity, rate: 33 },
    ],
    surchargeOrCessPercent: 0,
    notes:
      'Uses Canadian federal tax brackets and Basic Personal Amount estimate. Provincial income tax and provincial sales tax vary by province.',
  },
  AU: {
    code: 'AU',
    name: 'Australia',
    currency: 'AUD',
    defaultUnitSystem: 'metric',
    fiscalYearLabel: 'FY 2024-25 Resident Baseline',
    standardDeduction: 0,
    payrollRatePercent: 2,
    payrollLabel: 'Medicare Levy (2%)',
    defaultGstVatRate: 10,
    taxLabel: 'GST',
    taxSlabs: [
      { upTo: 18200, rate: 0 },
      { upTo: 45000, rate: 16 },
      { upTo: 135000, rate: 30 },
      { upTo: 190000, rate: 37 },
      { upTo: Infinity, rate: 45 },
    ],
    surchargeOrCessPercent: 0,
    notes:
      'Uses Australian Stage 3 resident tax brackets (FY 2024-25) plus 2% Medicare Levy estimate. Superannuation (11.5%) is typically employer-paid on top of base salary.',
  },
};

export const COUNTRY_LIST = Object.values(COUNTRIES);

export function computeProgressiveTax(
  grossAnnual: number,
  countryCode: CountryCode
): {
  taxableIncome: number;
  incomeTax: number;
  cessOrSurcharge: number;
  totalIncomeTax: number;
  effectiveRate: number;
} {
  const cfg = COUNTRIES[countryCode] ?? COUNTRIES.GLOBAL;
  const taxableIncome = Math.max(0, grossAnnual - cfg.standardDeduction);
  let remaining = taxableIncome;
  let prevCap = 0;
  let tax = 0;

  for (const slab of cfg.taxSlabs) {
    if (remaining <= 0) break;
    const width = slab.upTo === Infinity ? remaining : Math.max(0, slab.upTo - prevCap);
    const inBracket = Math.min(remaining, width);
    tax += inBracket * (slab.rate / 100);
    remaining -= inBracket;
    prevCap = slab.upTo;
  }

  const cessOrSurcharge = tax * ((cfg.surchargeOrCessPercent || 0) / 100);
  const totalIncomeTax = tax + cessOrSurcharge;
  const effectiveRate = grossAnnual > 0 ? (totalIncomeTax / grossAnnual) * 100 : 0;

  return {
    taxableIncome,
    incomeTax: tax,
    cessOrSurcharge,
    totalIncomeTax,
    effectiveRate,
  };
}
