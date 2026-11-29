import { addDays, format, isValid, parseISO } from 'date-fns';
import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { CalculationError, fmtCur, fmtNum, num, str } from './helpers';

export function runBusinessEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'biz_margin_markup': {
      const mode = String(params.mode || 'margin');
      const cost = num(inputs, 'cost', { min: 0, label: 'Cost' });
      const revenue = num(inputs, 'revenue', { min: 0, label: 'Revenue / Selling Price' });
      if (revenue === 0 && mode !== 'markup_to_margin') {
        throw new CalculationError('Revenue / Selling Price must be greater than 0.');
      }
      const profit = revenue - cost;
      const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
      const markup = cost > 0 ? (profit / cost) * 100 : 0;

      if (mode === 'gross_profit' || mode === 'net_profit') {
        return {
          primary: { label: mode === 'gross_profit' ? 'Gross Profit' : 'Net Profit', value: profit, formatted: fmtCur(profit, ctx) },
          secondary: [
            { label: 'Profit Margin', value: margin, formatted: `${fmtNum(margin, ctx)}%` },
            { label: 'Markup %', value: markup, formatted: `${fmtNum(markup, ctx)}%` },
          ],
          steps: [
            `Profit = ${fmtCur(revenue, ctx)} - ${fmtCur(cost, ctx)} = ${fmtCur(profit, ctx)}`,
            `Margin = (${fmtCur(profit, ctx)} ÷ ${fmtCur(revenue, ctx)}) × 100 = ${fmtNum(margin, ctx)}%`,
          ],
        };
      }

      if (mode === 'markup') {
        return {
          primary: { label: 'Markup Percentage', value: markup, formatted: `${fmtNum(markup, ctx)}%` },
          secondary: [
            { label: 'Profit Amount', value: profit, formatted: fmtCur(profit, ctx) },
            { label: 'Gross Margin %', value: margin, formatted: `${fmtNum(margin, ctx)}%` },
          ],
          steps: [`Markup = (${fmtCur(profit, ctx)} ÷ ${fmtCur(cost, ctx)}) × 100 = ${fmtNum(markup, ctx)}%`],
        };
      }

      return {
        primary: { label: 'Profit Margin', value: margin, formatted: `${fmtNum(margin, ctx)}%` },
        secondary: [
          { label: 'Net / Gross Profit', value: profit, formatted: fmtCur(profit, ctx) },
          { label: 'Markup on Cost', value: markup, formatted: `${fmtNum(markup, ctx)}%` },
        ],
        steps: [
          `Profit = ${fmtCur(revenue, ctx)} - ${fmtCur(cost, ctx)} = ${fmtCur(profit, ctx)}`,
          `Margin = (${fmtCur(profit, ctx)} ÷ ${fmtCur(revenue, ctx)}) × 100 = ${fmtNum(margin, ctx)}%`,
          `Markup = (${fmtCur(profit, ctx)} ÷ ${fmtCur(cost, ctx)}) × 100 = ${fmtNum(markup, ctx)}%`,
        ],
      };
    }

    case 'biz_markup_converter': {
      const markupPct = num(inputs, 'markupPercent', { min: 0, max: 10000, label: 'Markup (%)' });
      const marginPct = (markupPct / (100 + markupPct)) * 100;
      const multiplier = 1 + markupPct / 100;
      return {
        primary: { label: 'Equivalent Gross Margin', value: marginPct, formatted: `${fmtNum(marginPct, ctx)}%` },
        secondary: [
          { label: 'Markup %', value: markupPct, formatted: `${fmtNum(markupPct, ctx)}%` },
          { label: 'Price Multiplier on Cost', value: multiplier, formatted: `${fmtNum(multiplier, ctx)}×` },
        ],
        steps: [`Margin = ${markupPct} ÷ (100 + ${markupPct}) × 100 = ${fmtNum(marginPct, ctx)}%`],
      };
    }

    case 'biz_pricing': {
      const cost = num(inputs, 'cost', { min: 0, label: 'Cost Price' });
      const pct = num(inputs, 'percent', { min: 0, max: 99.9, label: 'Target Margin or Markup (%)' });
      const byMargin = str(inputs, 'mode', String(params.mode || 'margin')) === 'margin';
      const price = byMargin ? cost / (1 - pct / 100) : cost * (1 + pct / 100);
      const profit = price - cost;
      return {
        primary: { label: String(params.resultLabel || 'Recommended Selling Price'), value: price, formatted: fmtCur(price, ctx) },
        secondary: [
          { label: 'Profit per Unit', value: profit, formatted: fmtCur(profit, ctx) },
          { label: 'Gross Margin', value: price > 0 ? (profit / price) * 100 : 0, formatted: `${fmtNum(price > 0 ? (profit / price) * 100 : 0, ctx)}%` },
          { label: 'Markup on Cost', value: cost > 0 ? (profit / cost) * 100 : 0, formatted: `${fmtNum(cost > 0 ? (profit / cost) * 100 : 0, ctx)}%` },
        ],
        steps: [
          byMargin
            ? `Price from ${pct}% margin = ${fmtCur(cost, ctx)} ÷ (1 - ${pct / 100}) = ${fmtCur(price, ctx)}`
            : `Price from ${pct}% markup = ${fmtCur(cost, ctx)} × (1 + ${pct / 100}) = ${fmtCur(price, ctx)}`,
        ],
      };
    }

    case 'biz_break_even': {
      const fixed = num(inputs, 'fixedCosts', { min: 0, label: 'Fixed Costs' });
      const price = num(inputs, 'unitPrice', { min: 0.01, label: 'Selling Price per Unit' });
      const varCost = num(inputs, 'variableCost', { min: 0, label: 'Variable Cost per Unit' });
      const contribution = price - varCost;
      if (contribution <= 0) {
        throw new CalculationError('Selling price per unit must exceed variable cost per unit to break even.');
      }
      const units = fixed / contribution;
      const revenue = units * price;
      const contribMarginRatio = (contribution / price) * 100;
      const mode = String(params.mode || 'break_even');
      return {
        primary:
          mode === 'contribution'
            ? { label: 'Contribution Margin per Unit', value: contribution, formatted: fmtCur(contribution, ctx) }
            : { label: 'Break-Even Units', value: Math.ceil(units), formatted: `${fmtNum(units, ctx)} units` },
        secondary: [
          { label: 'Break-Even Revenue', value: revenue, formatted: fmtCur(revenue, ctx) },
          { label: 'Contribution Margin / Unit', value: contribution, formatted: fmtCur(contribution, ctx) },
          { label: 'Contribution Margin Ratio', value: contribMarginRatio, formatted: `${fmtNum(contribMarginRatio, ctx)}%` },
        ],
        chart: {
          type: 'line',
          title: 'Revenue vs Total Cost',
          xKey: 'units',
          data: [0, 0.5, 1, 1.5, 2].map((mult) => {
            const u = Math.round(units * mult);
            return {
              units: `${u}`,
              revenue: Math.round(u * price),
              totalCost: Math.round(fixed + u * varCost),
            };
          }),
          series: [
            { key: 'revenue', label: 'Revenue', color: '#0d9488' },
            { key: 'totalCost', label: 'Total Cost', color: '#dc2626' },
          ],
        },
        steps: [
          `Contribution Margin per Unit = ${fmtCur(price, ctx)} - ${fmtCur(varCost, ctx)} = ${fmtCur(contribution, ctx)}`,
          `Break-Even Units = ${fmtCur(fixed, ctx)} ÷ ${fmtCur(contribution, ctx)} = ${fmtNum(units, ctx)} units`,
          `Break-Even Revenue = ${fmtCur(revenue, ctx)}`,
        ],
      };
    }

    case 'biz_valuation_ebitda': {
      const mode = String(params.mode || 'ebitda');
      if (mode === 'ebitda') {
        const netIncome = num(inputs, 'netIncome', { label: 'Net Income' });
        const interest = num(inputs, 'interest', { min: 0, defaultVal: 0, label: 'Interest Expense' });
        const taxes = num(inputs, 'taxes', { min: 0, defaultVal: 0, label: 'Taxes' });
        const depr = num(inputs, 'depreciation', { min: 0, defaultVal: 0, label: 'Depreciation & Amortization' });
        const revenue = inputs.revenue ? num(inputs, 'revenue', { min: 1, label: 'Revenue' }) : 0;
        const ebitda = netIncome + interest + taxes + depr;
        return {
          primary: { label: 'EBITDA', value: ebitda, formatted: fmtCur(ebitda, ctx) },
          secondary: [
            { label: 'EBIT (Operating Income)', value: netIncome + interest + taxes, formatted: fmtCur(netIncome + interest + taxes, ctx) },
            ...(revenue > 0 ? [{ label: 'EBITDA Margin', value: (ebitda / revenue) * 100, formatted: `${fmtNum((ebitda / revenue) * 100, ctx)}%` }] : []),
          ],
          steps: [`EBITDA = ${fmtCur(netIncome, ctx)} + ${fmtCur(interest, ctx)} + ${fmtCur(taxes, ctx)} + ${fmtCur(depr, ctx)} = ${fmtCur(ebitda, ctx)}`],
        };
      }
      // Valuation
      const earnings = num(inputs, 'annualEarnings', { min: 0, label: 'Annual SDE / EBITDA / Profit' });
      const multiple = num(inputs, 'multiple', { min: 0.1, max: 100, defaultVal: 4, label: 'Valuation Multiple (×)' });
      const debt = num(inputs, 'debt', { min: 0, defaultVal: 0, label: 'Total Debt' });
      const cash = num(inputs, 'cash', { min: 0, defaultVal: 0, label: 'Cash & Equivalents' });
      const ev = earnings * multiple;
      const equityVal = ev - debt + cash;
      return {
        primary: { label: 'Estimated Enterprise Value', value: ev, formatted: fmtCur(ev, ctx) },
        secondary: [
          { label: 'Implied Equity Value', value: equityVal, formatted: fmtCur(equityVal, ctx) },
          { label: 'Applied Multiple', value: multiple, formatted: `${fmtNum(multiple, ctx)}×` },
        ],
        steps: [
          `Enterprise Value = ${fmtCur(earnings, ctx)} × ${multiple}× = ${fmtCur(ev, ctx)}`,
          `Equity Value = EV - Debt + Cash = ${fmtCur(equityVal, ctx)}`,
        ],
      };
    }

    case 'biz_saas_metrics': {
      const mode = String(params.mode || 'cac_ltv');
      if (mode === 'cac') {
        const spend = num(inputs, 'marketingSpend', { min: 0, label: 'Sales & Marketing Spend' });
        const newCustomers = num(inputs, 'newCustomers', { min: 1, label: 'New Customers Acquired' });
        const cac = spend / newCustomers;
        return {
          primary: { label: 'Customer Acquisition Cost (CAC)', value: cac, formatted: fmtCur(cac, ctx) },
          secondary: [
            { label: 'Total Spend', value: spend, formatted: fmtCur(spend, ctx) },
            { label: 'New Customers', value: newCustomers, formatted: fmtNum(newCustomers, ctx) },
          ],
          steps: [`CAC = ${fmtCur(spend, ctx)} ÷ ${newCustomers} = ${fmtCur(cac, ctx)}`],
        };
      }
      if (mode === 'ltv') {
        const arpu = num(inputs, 'arpu', { min: 0, label: 'Avg Monthly Revenue per User (ARPU)' });
        const marginPct = num(inputs, 'grossMargin', { min: 1, max: 100, defaultVal: 75, label: 'Gross Margin (%)' }) / 100;
        const churnPct = num(inputs, 'monthlyChurn', { min: 0.01, max: 100, defaultVal: 3, label: 'Monthly Churn Rate (%)' }) / 100;
        const ltv = (arpu * marginPct) / churnPct;
        return {
          primary: { label: 'Customer Lifetime Value (LTV)', value: ltv, formatted: fmtCur(ltv, ctx) },
          secondary: [
            { label: 'Average Customer Lifespan', value: 1 / churnPct, formatted: `${fmtNum(1 / churnPct, ctx)} months` },
            { label: 'Gross Monthly Profit / Customer', value: arpu * marginPct, formatted: fmtCur(arpu * marginPct, ctx) },
          ],
          steps: [`LTV = (${fmtCur(arpu, ctx)} × ${(marginPct * 100).toFixed(0)}%) ÷ ${(churnPct * 100).toFixed(2)}% = ${fmtCur(ltv, ctx)}`],
        };
      }
      if (mode === 'ltv_cac') {
        const ltv = num(inputs, 'ltv', { min: 0, label: 'Customer Lifetime Value (LTV)' });
        const cac = num(inputs, 'cac', { min: 0.01, label: 'Customer Acquisition Cost (CAC)' });
        const ratio = ltv / cac;
        const badge = ratio >= 3 ? 'Healthy (≥ 3:1)' : ratio >= 1 ? 'Needs Optimization' : 'Unsustainable (< 1:1)';
        return {
          primary: { label: 'LTV : CAC Ratio', value: ratio, formatted: `${fmtNum(ratio, ctx)} : 1`, badge },
          secondary: [
            { label: 'LTV', value: ltv, formatted: fmtCur(ltv, ctx) },
            { label: 'CAC', value: cac, formatted: fmtCur(cac, ctx) },
          ],
          steps: [`LTV : CAC = ${fmtCur(ltv, ctx)} ÷ ${fmtCur(cac, ctx)} = ${fmtNum(ratio, ctx)} : 1`],
        };
      }
      if (mode === 'churn') {
        const start = num(inputs, 'startCustomers', { min: 1, label: 'Customers at Start' });
        const lost = num(inputs, 'lostCustomers', { min: 0, max: start, label: 'Customers Lost' });
        const churn = (lost / start) * 100;
        return {
          primary: { label: 'Churn Rate', value: churn, formatted: `${fmtNum(churn, ctx)}%` },
          secondary: [
            { label: 'Retention Rate', value: 100 - churn, formatted: `${fmtNum(100 - churn, ctx)}%` },
            { label: 'Implied Avg Lifespan', value: churn > 0 ? 100 / churn : Infinity, formatted: churn > 0 ? `${fmtNum(100 / churn, ctx)} periods` : '∞' },
          ],
          steps: [`Churn Rate = (${lost} ÷ ${start}) × 100 = ${fmtNum(churn, ctx)}%`],
        };
      }
      // conversion or growth rate
      if (mode === 'conversion') {
        const conversions = num(inputs, 'conversions', { min: 0, label: 'Conversions / Sales' });
        const visitors = num(inputs, 'visitors', { min: 1, label: 'Total Visitors / Leads' });
        const rate = (conversions / visitors) * 100;
        return {
          primary: { label: 'Conversion Rate', value: rate, formatted: `${fmtNum(rate, ctx)}%` },
          secondary: [{ label: 'Visitors per Conversion', value: conversions > 0 ? visitors / conversions : 0, formatted: conversions > 0 ? fmtNum(visitors / conversions, ctx) : '—' }],
          steps: [`Conversion Rate = (${conversions} ÷ ${visitors}) × 100 = ${fmtNum(rate, ctx)}%`],
        };
      }
      // Growth rate / CAGR
      const startVal = num(inputs, 'startValue', { min: 0.0001, label: 'Starting Value / Revenue' });
      const endVal = num(inputs, 'endValue', { min: 0, label: 'Ending Value / Revenue' });
      const periods = inputs.periods ? num(inputs, 'periods', { min: 1, defaultVal: 1, label: 'Number of Periods' }) : 1;
      const totalGrowth = ((endVal - startVal) / startVal) * 100;
      const cagr = (Math.pow(endVal / startVal, 1 / periods) - 1) * 100;
      return {
        primary: { label: periods > 1 ? 'Compound Growth Rate (CAGR)' : 'Growth Rate', value: periods > 1 ? cagr : totalGrowth, formatted: `${fmtNum(periods > 1 ? cagr : totalGrowth, ctx)}%` },
        secondary: [
          { label: 'Absolute Change', value: endVal - startVal, formatted: fmtCur(endVal - startVal, ctx) },
          { label: 'Total Period Growth', value: totalGrowth, formatted: `${fmtNum(totalGrowth, ctx)}%` },
        ],
        steps: [`Growth = ((${endVal} - ${startVal}) ÷ ${startVal}) × 100 = ${fmtNum(totalGrowth, ctx)}%`],
      };
    }

    case 'biz_working_capital': {
      const mode = String(params.mode || 'working_capital');
      const ca = num(inputs, 'currentAssets', { min: 0, defaultVal: 0, label: 'Current Assets' });
      const cl = num(inputs, 'currentLiabilities', { min: 0, defaultVal: 0, label: 'Current Liabilities' });
      const inv = num(inputs, 'inventory', { min: 0, defaultVal: 0, label: 'Inventory' });

      if (mode === 'current_ratio') {
        if (cl <= 0) throw new CalculationError('Current Liabilities must be > 0.');
        const ratio = ca / cl;
        return {
          primary: { label: 'Current Ratio', value: ratio, formatted: `${fmtNum(ratio, ctx)} : 1` },
          secondary: [{ label: 'Working Capital', value: ca - cl, formatted: fmtCur(ca - cl, ctx) }],
          steps: [`Current Ratio = ${fmtCur(ca, ctx)} ÷ ${fmtCur(cl, ctx)} = ${fmtNum(ratio, ctx)}`],
        };
      }
      if (mode === 'quick_ratio') {
        if (cl <= 0) throw new CalculationError('Current Liabilities must be > 0.');
        const quick = (ca - inv) / cl;
        return {
          primary: { label: 'Quick Ratio (Acid-Test)', value: quick, formatted: `${fmtNum(quick, ctx)} : 1` },
          secondary: [{ label: 'Quick Assets', value: ca - inv, formatted: fmtCur(ca - inv, ctx) }],
          steps: [`Quick Ratio = (${fmtCur(ca, ctx)} - ${fmtCur(inv, ctx)}) ÷ ${fmtCur(cl, ctx)} = ${fmtNum(quick, ctx)}`],
        };
      }
      const wc = ca - cl;
      return {
        primary: { label: 'Net Working Capital', value: wc, formatted: fmtCur(wc, ctx) },
        secondary: [
          { label: 'Current Ratio', value: cl > 0 ? ca / cl : 0, formatted: cl > 0 ? `${fmtNum(ca / cl, ctx)} : 1` : '—' },
        ],
        steps: [`Working Capital = ${fmtCur(ca, ctx)} - ${fmtCur(cl, ctx)} = ${fmtCur(wc, ctx)}`],
      };
    }

    case 'biz_financial_ratios': {
      const mode = String(params.mode || 'roe');
      if (mode === 'debt_equity') {
        const debt = num(inputs, 'totalDebt', { min: 0, label: 'Total Debt / Liabilities' });
        const equity = num(inputs, 'equity', { min: 0.01, label: 'Shareholders’ Equity' });
        const dte = debt / equity;
        return {
          primary: { label: 'Debt-to-Equity Ratio', value: dte, formatted: `${fmtNum(dte, ctx)} : 1` },
          secondary: [{ label: 'Debt Share of Capital', value: (debt / (debt + equity)) * 100, formatted: `${fmtNum((debt / (debt + equity)) * 100, ctx)}%` }],
          steps: [`Debt-to-Equity = ${fmtCur(debt, ctx)} ÷ ${fmtCur(equity, ctx)} = ${fmtNum(dte, ctx)}`],
        };
      }
      if (mode === 'roa' || mode === 'roe') {
        const netIncome = num(inputs, 'netIncome', { label: 'Net Income' });
        const base = num(inputs, 'baseAmount', { min: 0.01, label: mode === 'roa' ? 'Total Assets' : 'Shareholders’ Equity' });
        const pct = (netIncome / base) * 100;
        return {
          primary: { label: mode === 'roa' ? 'Return on Assets (ROA)' : 'Return on Equity (ROE)', value: pct, formatted: `${fmtNum(pct, ctx)}%` },
          secondary: [{ label: 'Net Income', value: netIncome, formatted: fmtCur(netIncome, ctx) }],
          steps: [`${mode.toUpperCase()} = (${fmtCur(netIncome, ctx)} ÷ ${fmtCur(base, ctx)}) × 100 = ${fmtNum(pct, ctx)}%`],
        };
      }
      if (mode === 'asset_turnover') {
        const rev = num(inputs, 'revenue', { min: 0, label: 'Net Sales / Revenue' });
        const assets = num(inputs, 'avgAssets', { min: 0.01, label: 'Average Total Assets' });
        const ratio = rev / assets;
        return {
          primary: { label: 'Asset Turnover Ratio', value: ratio, formatted: `${fmtNum(ratio, ctx)}×` },
          secondary: [{ label: 'Revenue per Unit Asset', value: ratio, formatted: fmtCur(ratio, ctx) }],
          steps: [`Asset Turnover = ${fmtCur(rev, ctx)} ÷ ${fmtCur(assets, ctx)} = ${fmtNum(ratio, ctx)}×`],
        };
      }
      // Inventory & CCC metrics
      if (mode === 'inventory_turnover') {
        const cogs = num(inputs, 'cogs', { min: 0, label: 'Cost of Goods Sold (COGS)' });
        const avgInv = num(inputs, 'avgInventory', { min: 0.01, label: 'Average Inventory' });
        const turns = cogs / avgInv;
        const dio = turns > 0 ? 365 / turns : 0;
        return {
          primary: { label: 'Inventory Turnover', value: turns, formatted: `${fmtNum(turns, ctx)}× / yr` },
          secondary: [{ label: 'Days Inventory Outstanding (DIO)', value: dio, formatted: `${fmtNum(dio, ctx)} days` }],
          steps: [`Turns = ${fmtCur(cogs, ctx)} ÷ ${fmtCur(avgInv, ctx)} = ${fmtNum(turns, ctx)}×`, `DIO = 365 ÷ ${fmtNum(turns, ctx)} = ${fmtNum(dio, ctx)} days`],
        };
      }
      if (mode === 'ccc') {
        const dio = num(inputs, 'dio', { min: 0, label: 'Days Inventory Outstanding (DIO)' });
        const dso = num(inputs, 'dso', { min: 0, label: 'Days Sales Outstanding (DSO)' });
        const dpo = num(inputs, 'dpo', { min: 0, label: 'Days Payable Outstanding (DPO)' });
        const ccc = dio + dso - dpo;
        return {
          primary: { label: 'Cash Conversion Cycle', value: ccc, formatted: `${fmtNum(ccc, ctx)} days` },
          secondary: [{ label: 'Operating Cycle (DIO + DSO)', value: dio + dso, formatted: `${fmtNum(dio + dso, ctx)} days` }],
          steps: [`CCC = DIO (${dio}) + DSO (${dso}) - DPO (${dpo}) = ${fmtNum(ccc, ctx)} days`],
        };
      }
      if (mode === 'ar_ap_days') {
        const balance = num(inputs, 'balance', { min: 0, label: 'Receivables / Payables Balance' });
        const annualFlow = num(inputs, 'annualFlow', { min: 0.01, label: 'Annual Credit Sales / COGS' });
        const days = (balance / annualFlow) * 365;
        return {
          primary: { label: String(params.resultLabel || 'Days Outstanding'), value: days, formatted: `${fmtNum(days, ctx)} days` },
          secondary: [{ label: 'Turnover Ratio', value: balance > 0 ? annualFlow / balance : 0, formatted: balance > 0 ? `${fmtNum(annualFlow / balance, ctx)}×` : '—' }],
          steps: [`Days = (${fmtCur(balance, ctx)} ÷ ${fmtCur(annualFlow, ctx)}) × 365 = ${fmtNum(days, ctx)} days`],
        };
      }
      // Stock reorder point
      const dailySales = num(inputs, 'dailyUsage', { min: 0, label: 'Average Daily Usage / Sales' });
      const leadDays = num(inputs, 'leadTimeDays', { min: 0, label: 'Supplier Lead Time (Days)' });
      const safetyStock = num(inputs, 'safetyStock', { min: 0, defaultVal: 0, label: 'Safety Stock (Units)' });
      const rop = dailySales * leadDays + safetyStock;
      return {
        primary: { label: 'Reorder Point (ROP)', value: Math.ceil(rop), formatted: `${fmtNum(Math.ceil(rop), ctx)} units` },
        secondary: [{ label: 'Lead Time Demand', value: dailySales * leadDays, formatted: `${fmtNum(dailySales * leadDays, ctx)} units` }],
        steps: [`ROP = (${dailySales} × ${leadDays} days) + ${safetyStock} safety stock = ${fmtNum(rop, ctx)} units`],
      };
    }

    case 'biz_tax_gst_vat': {
      const amount = num(inputs, 'amount', { min: 0, label: 'Amount' });
      const rate = num(inputs, 'taxRate', { min: 0, max: 100, defaultVal: Number(params.defaultRate ?? 18), label: 'Tax / GST / VAT Rate (%)' });
      const taxMode = str(inputs, 'mode', String(params.defaultMode || 'exclusive'));

      let basePrice = 0;
      let taxAmount = 0;
      let totalPrice = 0;
      if (taxMode === 'inclusive') {
        totalPrice = amount;
        basePrice = amount / (1 + rate / 100);
        taxAmount = totalPrice - basePrice;
      } else {
        basePrice = amount;
        taxAmount = amount * (rate / 100);
        totalPrice = basePrice + taxAmount;
      }

      const isGst = Boolean(params.isGst);
      return {
        primary:
          taxMode === 'inclusive'
            ? { label: 'Net Pre-Tax Amount', value: basePrice, formatted: fmtCur(basePrice, ctx) }
            : { label: 'Gross Total (Incl. Tax)', value: totalPrice, formatted: fmtCur(totalPrice, ctx) },
        secondary: [
          { label: 'Pre-Tax Base Amount', value: basePrice, formatted: fmtCur(basePrice, ctx) },
          { label: `Total Tax (${rate}%)`, value: taxAmount, formatted: fmtCur(taxAmount, ctx) },
          ...(isGst
            ? [
                { label: `CGST (${rate / 2}%)`, value: taxAmount / 2, formatted: fmtCur(taxAmount / 2, ctx) },
                { label: `SGST (${rate / 2}%)`, value: taxAmount / 2, formatted: fmtCur(taxAmount / 2, ctx) },
              ]
            : []),
          { label: 'Total Payable', value: totalPrice, formatted: fmtCur(totalPrice, ctx) },
        ],
        steps: [
          taxMode === 'inclusive'
            ? `Base Price = ${fmtCur(amount, ctx)} ÷ (1 + ${rate}%) = ${fmtCur(basePrice, ctx)}`
            : `Tax = ${fmtCur(amount, ctx)} × ${rate}% = ${fmtCur(taxAmount, ctx)}`,
          `Total Price = ${fmtCur(totalPrice, ctx)}`,
        ],
      };
    }

    case 'biz_commission_discount': {
      const mode = String(params.mode || 'commission');
      if (mode === 'discount') {
        const price = num(inputs, 'price', { min: 0, label: 'Original Price' });
        const discountPct = num(inputs, 'discountPercent', { min: 0, max: 100, label: 'Discount (%)' });
        const savings = (price * discountPct) / 100;
        const finalPrice = price - savings;
        return {
          primary: { label: 'Final Price', value: finalPrice, formatted: fmtCur(finalPrice, ctx) },
          secondary: [{ label: 'Total Discount Saved', value: savings, formatted: fmtCur(savings, ctx) }],
          steps: [`Discount = ${fmtCur(price, ctx)} × ${discountPct}% = ${fmtCur(savings, ctx)}`, `Final = ${fmtCur(finalPrice, ctx)}`],
        };
      }
      if (mode === 'invoice_due') {
        const issueStr = str(inputs, 'issueDate');
        const termsDays = num(inputs, 'termsDays', { min: 0, max: 365, defaultVal: 30, label: 'Payment Terms (Days)' });
        const issue = parseISO(issueStr);
        if (!isValid(issue)) throw new CalculationError('Please enter a valid invoice issue date.');
        const due = addDays(issue, Math.round(termsDays));
        return {
          primary: { label: 'Invoice Due Date', value: format(due, 'yyyy-MM-dd'), formatted: format(due, 'MMMM d, yyyy') },
          secondary: [{ label: 'Day of Week', value: format(due, 'EEEE'), formatted: format(due, 'EEEE') }],
          steps: [`${format(issue, 'PPP')} + ${termsDays} days (Net ${termsDays}) = ${format(due, 'PPP')}`],
        };
      }
      if (mode === 'po_startup_ops') {
        const fixed = num(inputs, 'fixed', { min: 0, defaultVal: 0, label: 'Fixed / Base Costs' });
        const variable = num(inputs, 'variable', { min: 0, defaultVal: 0, label: 'Variable / Unit Costs' });
        const qty = inputs.quantity !== undefined ? num(inputs, 'quantity', { min: 1, defaultVal: 1, label: 'Quantity / Months' }) : 1;
        const taxPct = inputs.taxRate !== undefined ? num(inputs, 'taxRate', { min: 0, max: 50, defaultVal: 0, label: 'Tax / Contingency (%)' }) : 0;
        const subtotal = fixed + variable * qty;
        const total = subtotal * (1 + taxPct / 100);
        return {
          primary: { label: 'Total Cost', value: total, formatted: fmtCur(total, ctx) },
          secondary: [
            { label: 'Subtotal', value: subtotal, formatted: fmtCur(subtotal, ctx) },
            { label: 'Tax / Contingency', value: total - subtotal, formatted: fmtCur(total - subtotal, ctx) },
          ],
          steps: [`Subtotal = ${fmtCur(fixed, ctx)} + (${fmtCur(variable, ctx)} × ${qty}) = ${fmtCur(subtotal, ctx)}`, `With ${taxPct}% buffer/tax = ${fmtCur(total, ctx)}`],
        };
      }
      // Sales commission
      const sales = num(inputs, 'salesAmount', { min: 0, label: 'Total Sales Amount' });
      const ratePct = num(inputs, 'commissionRate', { min: 0, max: 100, label: 'Commission Rate (%)' });
      const baseSalary = inputs.baseSalary ? num(inputs, 'baseSalary', { min: 0, defaultVal: 0, label: 'Base Pay' }) : 0;
      const commission = (sales * ratePct) / 100;
      return {
        primary: { label: 'Commission Earned', value: commission, formatted: fmtCur(commission, ctx) },
        secondary: [
          { label: 'Total Compensation (Base + Comm.)', value: baseSalary + commission, formatted: fmtCur(baseSalary + commission, ctx) },
        ],
        steps: [`Commission = ${fmtCur(sales, ctx)} × ${ratePct}% = ${fmtCur(commission, ctx)}`],
      };
    }

    case 'biz_revenue': {
      const units = num(inputs, 'units', { min: 0, label: 'Units Sold' });
      const price = num(inputs, 'unitPrice', { min: 0, label: 'Price per Unit' });
      const rev = units * price;
      return {
        primary: { label: 'Total Revenue', value: rev, formatted: fmtCur(rev, ctx) },
        secondary: [{ label: 'Units', value: units, formatted: fmtNum(units, ctx) }],
        steps: [`Revenue = ${units} × ${fmtCur(price, ctx)} = ${fmtCur(rev, ctx)}`],
      };
    }

    default:
      throw new CalculationError(`Unknown business engine: ${engineId}`);
  }
}
