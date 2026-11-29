'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertCircle,
  Bookmark,
  Check,
  Columns2,
  Copy,
  Download,
  FileSpreadsheet,
  History,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  Trash2,
} from 'lucide-react';
import { CURRENCY_LIST } from '@/lib/config/currencies';
import { SITE_CONFIG } from '@/lib/config/site';
import { runCalculation } from '@/lib/engines';
import {
  clearHistory,
  getFavoriteIds,
  getHistory,
  getUserPrefs,
  pushHistory,
  pushRecentId,
  saveUserPrefs,
  toggleFavoriteId,
  type HistoryEntry,
} from '@/lib/storage/local';
import { trackEvent } from '@/lib/analytics/track';
import type {
  CalculationContext,
  CalculationOutput,
  CalculatorDefinition,
  CurrencyCode,
  InputField,
} from '@/lib/types/calculator';

const ResultChart = dynamic(
  () => import('./ResultChart').then((m) => m.ResultChart),
  { ssr: false, loading: () => <div className="mt-6 h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" /> }
);

interface CalculatorWorkspaceProps {
  calculator: CalculatorDefinition;
}

function buildDefaults(inputs: InputField[]): Record<string, unknown> {
  return Object.fromEntries(
    inputs.map((f) => [
      f.key,
      Array.isArray(f.defaultValue) ? f.defaultValue.map((r) => ({ ...r })) : f.defaultValue,
    ])
  );
}

function shouldShowField(field: InputField, values: Record<string, unknown>): boolean {
  if (!field.showWhen) return true;
  const current = values[field.showWhen.field];
  if (field.showWhen.equals !== undefined) return current === field.showWhen.equals;
  if (field.showWhen.notEquals !== undefined) return current !== field.showWhen.notEquals;
  return true;
}

export function CalculatorWorkspace({ calculator }: CalculatorWorkspaceProps) {
  const [values, setValues] = useState<Record<string, unknown>>(() => buildDefaults(calculator.inputs));
  const [compareMode, setCompareMode] = useState(false);
  const [compareValues, setCompareValues] = useState<Record<string, unknown>>(() =>
    buildDefaults(calculator.inputs)
  );
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [precision, setPrecision] = useState<number>(calculator.defaultPrecision ?? 2);
  const [isFav, setIsFav] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Hydrate URL query parameters, local prefs, recent list & favorites
  useEffect(() => {
    const prefs = getUserPrefs();
    if (calculator.supportsCountry?.includes('IN') && !calculator.supportsCountry?.includes('US')) {
      setCurrency('INR');
    } else {
      setCurrency(prefs.currency || 'USD');
    }

    pushRecentId(calculator.id);
    setIsFav(getFavoriteIds().includes(calculator.id));
    setHistory(getHistory().filter((h) => h.calculatorId === calculator.id));
    trackEvent('calculator_view', { calculator_id: calculator.id, category: calculator.category });

    if (typeof window !== 'undefined' && window.location.search) {
      const sp = new URLSearchParams(window.location.search);
      const patched: Record<string, unknown> = { ...buildDefaults(calculator.inputs) };
      let hasAny = false;
      for (const f of calculator.inputs) {
        const raw = sp.get(f.key);
        if (raw !== null) {
          hasAny = true;
          if (f.type === 'number' || f.type === 'currency' || f.type === 'percentage') {
            patched[f.key] = raw === '' ? '' : Number(raw);
          } else if (f.type === 'boolean') {
            patched[f.key] = raw === 'true';
          } else if (f.type === 'repeater') {
            try {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) patched[f.key] = parsed;
            } catch {
              // ignore malformed repeater URL param
            }
          } else {
            patched[f.key] = raw;
          }
        }
      }
      if (hasAny) setValues(patched);
    }
  }, [calculator]);

  const context: CalculationContext = useMemo(
    () => ({
      currency,
      country: (calculator.supportsCountry?.[0] || 'GLOBAL'),
      unitSystem: 'metric',
      precision,
    }),
    [currency, calculator.supportsCountry, precision]
  );

  const { output, error } = useMemo<{ output: CalculationOutput | null; error: string | null }>(() => {
    try {
      const res = runCalculation(calculator, values, context);
      return { output: res, error: null };
    } catch (err) {
      return {
        output: null,
        error: err instanceof Error ? err.message : 'Invalid input values.',
      };
    }
  }, [calculator, values, context]);

  const compareResult = useMemo<{ output: CalculationOutput | null; error: string | null }>(() => {
    if (!compareMode) return { output: null, error: null };
    try {
      return { output: runCalculation(calculator, compareValues, context), error: null };
    } catch (err) {
      return {
        output: null,
        error: err instanceof Error ? err.message : 'Invalid scenario B values.',
      };
    }
  }, [compareMode, calculator, compareValues, context]);

  const updateField = useCallback((key: string, val: unknown, isCompare = false) => {
    const setter = isCompare ? setCompareValues : setValues;
    setter((prev) => ({ ...prev, [key]: val }));
  }, []);

  const handleReset = () => {
    setValues(buildDefaults(calculator.inputs));
    setCompareValues(buildDefaults(calculator.inputs));
  };

  const handleClear = () => {
    const cleared: Record<string, unknown> = {};
    for (const f of calculator.inputs) {
      if (f.type === 'repeater') cleared[f.key] = Array.isArray(f.defaultValue) ? f.defaultValue.slice(0, 1) : [];
      else if (f.type === 'select' || f.type === 'radio') cleared[f.key] = f.defaultValue;
      else cleared[f.key] = '';
    }
    setValues(cleared);
  };

  const handleSaveToHistory = () => {
    if (!output) return;
    const next = pushHistory({
      calculatorId: calculator.id,
      calculatorName: calculator.name,
      route: calculator.route,
      primaryLabel: output.primary.label,
      primaryFormatted: output.primary.formatted,
    });
    setHistory(next.filter((h) => h.calculatorId === calculator.id));
    trackEvent('calculation_completed', { calculator_id: calculator.id, category: calculator.category });
  };

  const handleCopy = async () => {
    if (!output) return;
    const lines = [
      `${calculator.name} (${SITE_CONFIG.brandName})`,
      `${output.primary.label}: ${output.primary.formatted}`,
      ...output.secondary.map((s) => `${s.label}: ${s.formatted}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      trackEvent('copy_result', { calculator_id: calculator.id });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShare = async () => {
    const sp = new URLSearchParams();
    for (const f of calculator.inputs) {
      const v = values[f.key];
      if (v !== undefined && v !== '') {
        sp.set(f.key, typeof v === 'object' ? JSON.stringify(v) : String(v));
      }
    }
    const url = `${window.location.origin}${calculator.route}?${sp.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setShared(true);
      trackEvent('share_url', { calculator_id: calculator.id });
      setTimeout(() => setShared(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleDownloadCsv = () => {
    if (!output) return;
    const rowsData: string[][] = [['Metric', 'Value']];
    rowsData.push([output.primary.label, output.primary.formatted]);
    output.secondary.forEach((s) => rowsData.push([s.label, s.formatted]));
    if (output.table) {
      rowsData.push([]);
      rowsData.push(output.table.columns.map((c) => c.label));
      output.table.rows.forEach((r) => {
        rowsData.push(output.table!.columns.map((c) => String(r[c.key] ?? '')));
      });
    }
    const csv = rowsData
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${calculator.slug}-results.csv`;
    a.click();
    URL.revokeObjectURL(url);
    trackEvent('csv_export', { calculator_id: calculator.id });
  };

  const handleDownloadPdf = async () => {
    if (!output) return;
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 48;
    doc.setFontSize(18);
    doc.text(`${calculator.name}`, 40, y);
    y += 18;
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`${SITE_CONFIG.brandName} — ${SITE_CONFIG.siteUrl}${calculator.route}`, 40, y);
    y += 28;
    doc.setTextColor(15);
    doc.setFontSize(14);
    doc.text(`${output.primary.label}: ${output.primary.formatted}`, 40, y);
    y += 24;

    doc.setFontSize(11);
    output.secondary.forEach((s) => {
      if (y > 760) { doc.addPage(); y = 48; }
      doc.text(`• ${s.label}: ${s.formatted}`, 44, y);
      y += 18;
    });

    if (output.steps.length > 0) {
      y += 12;
      doc.setFontSize(12);
      doc.text('Calculation Steps:', 40, y);
      y += 18;
      doc.setFontSize(10);
      output.steps.forEach((step, idx) => {
        if (y > 760) { doc.addPage(); y = 48; }
        const lines = doc.splitTextToSize(`${idx + 1}. ${step}`, 510);
        doc.text(lines, 44, y);
        y += lines.length * 14 + 4;
      });
    }

    doc.save(`${calculator.slug}-report.pdf`);
    trackEvent('pdf_export', { calculator_id: calculator.id });
  };

  const renderField = (field: InputField, currentValues: Record<string, unknown>, isCompare = false) => {
    if (!shouldShowField(field, currentValues)) return null;
    const val = currentValues[field.key];
    const idAttr = `${isCompare ? 'cmp_' : ''}${field.key}`;

    if (field.type === 'repeater' && field.columns) {
      const list = Array.isArray(val) ? (val as Record<string, string | number>[]) : [];
      return (
        <div key={idAttr} className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {field.label}
            </label>
            <button
              type="button"
              onClick={() => {
                const newRow: Record<string, string | number> = {};
                field.columns!.forEach((c) => {
                  newRow[c.key] = c.defaultValue ?? (c.type === 'number' ? 1 : `Item ${list.length + 1}`);
                });
                updateField(field.key, [...list, newRow], isCompare);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-300"
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>
          <div className="space-y-2">
            {list.map((row, rIdx) => (
              <div key={rIdx} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-slate-800/50">
                {field.columns!.map((col) => (
                  <div key={col.key} className="min-w-[85px] flex-1">
                    <label className="mb-0.5 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {col.label}
                    </label>
                    <input
                      type={col.type === 'number' ? 'number' : 'text'}
                      value={row[col.key] ?? ''}
                      min={col.min}
                      max={col.max}
                      step={col.step}
                      placeholder={col.placeholder}
                      onChange={(e) => {
                        const updated = list.map((r, i) =>
                          i === rIdx
                            ? { ...r, [col.key]: col.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value }
                            : r
                        );
                        updateField(field.key, updated, isCompare);
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                ))}
                {list.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove row ${rIdx + 1}`}
                    onClick={() => updateField(field.key, list.filter((_, i) => i !== rIdx), isCompare)}
                    className="mt-4 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (field.type === 'select' && field.options) {
      return (
        <div key={idAttr}>
          <label htmlFor={idAttr} className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
            {field.label}
          </label>
          <select
            id={idAttr}
            value={String(val ?? field.defaultValue)}
            onChange={(e) => updateField(field.key, e.target.value, isCompare)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {field.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (field.type === 'radio' && field.options) {
      return (
        <fieldset key={idAttr}>
          <legend className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
            {field.label}
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {field.options.map((opt) => {
              const checked = String(val) === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    checked
                      ? 'border-blue-600 bg-blue-50/80 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name={idAttr}
                    value={opt.value}
                    checked={checked}
                    onChange={() => updateField(field.key, opt.value, isCompare)}
                    className="accent-blue-600"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      );
    }

    if (field.type === 'textarea') {
      return (
        <div key={idAttr}>
          <label htmlFor={idAttr} className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
            {field.label}
          </label>
          <textarea
            id={idAttr}
            rows={3}
            value={String(val ?? '')}
            placeholder={field.placeholder}
            onChange={(e) => updateField(field.key, e.target.value, isCompare)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      );
    }

    const inputType =
      field.type === 'currency' || field.type === 'percentage'
        ? 'number'
        : field.type === 'date'
        ? 'date'
        : field.type === 'time'
        ? 'time'
        : field.type === 'number'
        ? 'number'
        : 'text';

    return (
      <div key={idAttr}>
        <label htmlFor={idAttr} className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
          {field.label}
        </label>
        <div className="relative flex items-center">
          <input
            id={idAttr}
            type={inputType}
            value={val === undefined || val === null ? '' : String(val)}
            min={field.min}
            max={field.max}
            step={field.step}
            placeholder={field.placeholder}
            onChange={(e) => {
              const raw = e.target.value;
              if (inputType === 'number') {
                updateField(field.key, raw === '' ? '' : Number(raw), isCompare);
              } else {
                updateField(field.key, raw, isCompare);
              }
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {field.type === 'percentage' && (
            <span className="pointer-events-none absolute right-3.5 text-xs font-semibold text-slate-400">
              %
            </span>
          )}
        </div>
        {field.helpText && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{field.helpText}</p>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label={`${calculator.name} Workspace`}
      className="print-container rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      {/* Toolbar */}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          {calculator.supportsCurrency && (
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Currency:</span>
              <select
                aria-label="Select currency"
                value={currency}
                onChange={(e) => {
                  const next = e.target.value as CurrencyCode;
                  setCurrency(next);
                  saveUserPrefs({ currency: next });
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {CURRENCY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol.trim()})
                  </option>
                ))}
              </select>
            </label>
          )}

          {calculator.supportsPrecision !== false && (
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Decimals:</span>
              <select
                aria-label="Decimal precision"
                value={precision}
                onChange={(e) => setPrecision(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {[0, 1, 2, 3, 4, 6].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {calculator.supportsComparison && (
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                compareMode
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              {compareMode ? 'Exit Compare' : 'Compare Scenarios'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = toggleFavoriteId(calculator.id);
              setIsFav(next.includes(calculator.id));
            }}
            aria-pressed={isFav}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
              isFav
                ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
            {isFav ? 'Saved' : 'Save'}
          </button>

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            <History className="h-3.5 w-3.5" />
            History ({history.length})
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Input Form */}
        <div className="space-y-4 lg:col-span-5">
          <div className="space-y-3.5">
            {calculator.inputs.map((field) => renderField(field, values, false))}
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleSaveToHistory}
              disabled={!output}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" /> Save to History
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-7" aria-live="polite">
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <p className="font-semibold">Check Input Values</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          ) : output ? (
            <div className="space-y-4">
              {/* Primary Result Card */}
              <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/90 to-teal-50/50 p-5 dark:border-blue-900/60 dark:from-blue-950/50 dark:to-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      {output.primary.label}
                    </p>
                    <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                      {output.primary.formatted}
                    </p>
                  </div>
                  {output.primary.badge && (
                    <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-300">
                      {output.primary.badge}
                    </span>
                  )}
                </div>

                {/* Action Export Bar */}
                <div className="no-print mt-4 flex flex-wrap gap-2 border-t border-blue-200/60 pt-3 dark:border-blue-900/50">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {shared ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
                    {shared ? 'Link Copied' : 'Share URL'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print
                  </button>
                </div>
              </div>

              {/* Secondary Metrics */}
              {output.secondary.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {output.secondary.map((item, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">
                        {item.formatted}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Warnings */}
              {output.warnings && output.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  {output.warnings.map((w, i) => (
                    <p key={i}>{w}</p>
                  ))}
                </div>
              )}

              {/* Step-by-step calculation */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Step-by-Step Calculation
                </h3>
                <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {output.steps.map((step, i) => (
                    <li key={i} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Scenario Comparison Panel */}
      {compareMode && (
        <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-900 dark:bg-blue-950/20">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Scenario B Comparison
          </h3>
          <div className="mt-4 grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              {calculator.inputs.map((field) => renderField(field, compareValues, true))}
            </div>
            <div className="lg:col-span-7">
              {compareResult.error ? (
                <p className="text-sm text-rose-600">{compareResult.error}</p>
              ) : compareResult.output && output ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5">Metric</th>
                        <th className="px-4 py-2.5 text-right">Scenario A</th>
                        <th className="px-4 py-2.5 text-right">Scenario B</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr className="font-semibold">
                        <td className="px-4 py-2.5">{output.primary.label}</td>
                        <td className="px-4 py-2.5 text-right text-blue-600 dark:text-blue-400">{output.primary.formatted}</td>
                        <td className="px-4 py-2.5 text-right text-teal-600 dark:text-teal-400">{compareResult.output.primary.formatted}</td>
                      </tr>
                      {output.secondary.map((s, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{s.label}</td>
                          <td className="px-4 py-2 text-right">{s.formatted}</td>
                          <td className="px-4 py-2 text-right">{compareResult.output?.secondary[idx]?.formatted ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Chart */}
      {output?.chart && <ResultChart chart={output.chart} />}

      {/* Schedule / Breakdown Table */}
      {output?.table && output.table.rows.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="bg-slate-50 px-4 py-3 dark:bg-slate-800/60">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {output.table.title}
            </h3>
          </div>
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white text-xs uppercase text-slate-500 shadow-sm dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  {output.table.columns.map((c) => (
                    <th key={c.key} className={`px-4 py-2.5 ${c.align === 'right' ? 'text-right' : ''}`}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {output.table.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {output.table!.columns.map((c) => (
                      <td key={c.key} className={`px-4 py-2 ${c.align === 'right' ? 'text-right font-mono text-xs' : ''}`}>
                        {row[c.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Local Calculation History Drawer */}
      {showHistory && (
        <div className="no-print mt-6 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/30">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Saved Calculation History (Local Browser)
            </h3>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory(clearHistory(calculator.id).filter((h) => h.calculatorId === calculator.id))}
                className="text-xs font-medium text-rose-600 hover:underline"
              >
                Clear History
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              No saved runs yet. Click &ldquo;Save to History&rdquo; above to keep a local snapshot.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {history.map((h) => (
                <li
                  key={h.id}
                  className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs shadow-sm dark:bg-slate-900"
                >
                  <span>
                    <strong className="text-slate-800 dark:text-slate-100">{h.primaryLabel}:</strong>{' '}
                    <span className="font-semibold text-blue-600 dark:text-blue-400">{h.primaryFormatted}</span>
                  </span>
                  <span className="text-slate-400">
                    {new Date(h.timestamp).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-slate-400">
            Stored privately in your browser only. <Link href="/privacy-policy/" className="underline">Privacy Policy</Link>
          </p>
        </div>
      )}
    </section>
  );
}
