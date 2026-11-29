import Decimal from 'decimal.js';
import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { formatCurrency, formatNumber } from '@/lib/config/currencies';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export class CalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CalculationError';
  }
}

export function num(
  inputs: Record<string, unknown>,
  key: string,
  opts?: { min?: number; max?: number; label?: string; required?: boolean; defaultVal?: number }
): number {
  const raw = inputs[key];
  if (raw === undefined || raw === null || raw === '') {
    if (opts?.defaultVal !== undefined) return opts.defaultVal;
    if (opts?.required !== false) {
      throw new CalculationError(`Please enter a valid value for ${opts?.label || key}.`);
    }
    return 0;
  }
  const val = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(val)) {
    throw new CalculationError(`${opts?.label || key} must be a valid number.`);
  }
  if (opts?.min !== undefined && val < opts.min) {
    throw new CalculationError(`${opts?.label || key} must be at least ${opts.min}.`);
  }
  if (opts?.max !== undefined && val > opts.max) {
    throw new CalculationError(`${opts?.label || key} must not exceed ${opts.max}.`);
  }
  return val;
}

export function str(inputs: Record<string, unknown>, key: string, defaultVal = ''): string {
  const raw = inputs[key];
  if (raw === undefined || raw === null) return defaultVal;
  return String(raw).trim();
}

export function bool(inputs: Record<string, unknown>, key: string, defaultVal = false): boolean {
  const raw = inputs[key];
  if (raw === undefined || raw === null) return defaultVal;
  if (typeof raw === 'boolean') return raw;
  return raw === 'true' || raw === '1';
}

export function rows(
  inputs: Record<string, unknown>,
  key: string
): Record<string, string | number>[] {
  const raw = inputs[key];
  if (!Array.isArray(raw)) return [];
  return raw as Record<string, string | number>[];
}

export function fmtNum(val: number, ctx: CalculationContext, suffix = ''): string {
  const formatted = formatNumber(val, ctx.precision);
  return suffix ? `${formatted} ${suffix}` : formatted;
}

export function fmtCur(val: number, ctx: CalculationContext): string {
  return formatCurrency(val, ctx.currency, ctx.precision);
}

export function D(val: number | string): Decimal {
  return new Decimal(val);
}

export function parseNumberList(text: string, label = 'Numbers'): number[] {
  const parts = text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new CalculationError(`Please enter at least one number for ${label}.`);
  }
  const nums = parts.map((p) => {
    const n = Number(p);
    if (!Number.isFinite(n)) {
      throw new CalculationError(`"${p}" is not a valid number in ${label}.`);
    }
    return n;
  });
  return nums;
}

export function makeOutput(partial: CalculationOutput): CalculationOutput {
  return partial;
}
