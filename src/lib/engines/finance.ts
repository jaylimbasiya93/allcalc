import { CURRENCIES } from '@/lib/config/currencies';
import type { CalculationContext, CalculationOutput, CurrencyCode } from '@/lib/types/calculator';
import { CalculationError, D, fmtCur, fmtNum, num, rows, str } from './helpers';

export function runFinanceEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'fin_compound_interest': {
      const P = num(inputs, 'principal', { min: 0, label: 'Principal' });
      const rPct = num(inputs, 'rate', { min: 0, max: 100, label: 'Annual Interest Rate (%)' });
      const t = num(inputs, 'years', { min: 0.01, max: 100, label: 'Time Period (Years)' });
      const n = Number(str(inputs, 'compounding', '12'));
      const monthlyAdd = inputs.monthlyContribution !== undefined ? num(inputs, 'monthlyContribution', { min: 0, defaultVal: 0, label: 'Monthly Contribution' }) : 0;

      const r = rPct / 100;
      const chartData: Record<string, string | number>[] = [];
      const tableRows: Record<string, string | number>[] = [];

      let balance = D(P);
      let contributed = D(P);
      const stepsPerYear = 12;

      for (let yr = 1; yr <= Math.ceil(t); yr++) {
        const fraction = yr <= t ? 1 : t - Math.floor(t);
        const months = Math.round(12 * fraction);
        if (n === 365) {
          const factor = Math.pow(1 + r / 365, 365 * fraction);
          balance = balance.mul(factor).plus(
            r > 0 && monthlyAdd > 0
              ? D(monthlyAdd).mul((factor - 1) / (r / 12))
              : D(monthlyAdd).mul(months)
          );
          contributed = contributed.plus(D(monthlyAdd).mul(months));
        } else {
          const periodsInYr = n * fraction;
          for (let m = 0; m < months; m++) {
            balance = balance.plus(monthlyAdd);
            contributed = contributed.plus(monthlyAdd);
            if (n === 12) {
              balance = balance.mul(1 + r / 12);
            }
          }
          if (n !== 12) {
            const pFactor = Math.pow(1 + r / n, periodsInYr);
            balance = balance.mul(pFactor);
          }
        }
        const interestSoFar = balance.minus(contributed);
        chartData.push({
          year: `Yr ${yr}`,
          contributed: Number(contributed.toFixed(2)),
          interest: Number(Math.max(0, interestSoFar.toNumber()).toFixed(2)),
          total: Number(balance.toFixed(2)),
        });
        tableRows.push({
          year: `Year ${yr}`,
          contributed: fmtCur(contributed.toNumber(), ctx),
          interest: fmtCur(interestSoFar.toNumber(), ctx),
          balance: fmtCur(balance.toNumber(), ctx),
        });
      }

      // Exact closed-form for pure compound interest without monthlyAdd when integer years
      const exactTotal =
        monthlyAdd === 0
          ? D(P).mul(Math.pow(1 + r / n, n * t)).toNumber()
          : balance.toNumber();
      const totalContrib = P + monthlyAdd * t * stepsPerYear;
      const totalInterest = exactTotal - totalContrib;

      return {
        primary: { label: 'Future Value', value: exactTotal, formatted: fmtCur(exactTotal, ctx) },
        secondary: [
          { label: 'Total Principal / Invested', value: totalContrib, formatted: fmtCur(totalContrib, ctx) },
          { label: 'Total Interest Earned', value: totalInterest, formatted: fmtCur(totalInterest, ctx) },
          { label: 'Effective Annual Yield (APY)', value: (Math.pow(1 + r / n, n) - 1) * 100, formatted: `${fmtNum((Math.pow(1 + r / n, n) - 1) * 100, ctx)}%` },
        ],
        chart: {
          type: 'area',
          title: 'Growth Over Time',
          xKey: 'year',
          data: chartData,
          series: [
            { key: 'contributed', label: 'Principal', color: '#64748b' },
            { key: 'total', label: 'Total Value', color: '#2563eb' },
          ],
        },
        table: {
          title: 'Year-by-Year Compounding Schedule',
          columns: [
            { key: 'year', label: 'Period' },
            { key: 'contributed', label: 'Invested', align: 'right' },
            { key: 'interest', label: 'Interest', align: 'right' },
            { key: 'balance', label: 'Ending Balance', align: 'right' },
          ],
          rows: tableRows,
        },
        steps: [
          `Principal = ${fmtCur(P, ctx)}, Rate = ${rPct}% p.a., Compounded ${n}×/year, Duration = ${t} years`,
          `Formula: A = P(1 + r/n)^(nt)`,
          `Final Maturity Amount = ${fmtCur(exactTotal, ctx)}`,
        ],
      };
    }

    case 'fin_simple_interest': {
      const P = num(inputs, 'principal', { min: 0, label: 'Principal' });
      const R = num(inputs, 'rate', { min: 0, max: 100, label: 'Annual Rate (%)' });
      const T = num(inputs, 'years', { min: 0, max: 100, label: 'Time (Years)' });
      const interest = D(P).mul(R).mul(T).div(100).toNumber();
      const total = P + interest;
      return {
        primary: { label: 'Total Maturity Amount', value: total, formatted: fmtCur(total, ctx) },
        secondary: [
          { label: 'Simple Interest', value: interest, formatted: fmtCur(interest, ctx) },
          { label: 'Principal', value: P, formatted: fmtCur(P, ctx) },
        ],
        chart: {
          type: 'pie',
          title: 'Principal vs Interest',
          xKey: 'name',
          data: [
            { name: 'Principal', value: P },
            { name: 'Interest', value: interest },
          ],
          series: [{ key: 'value', label: 'Amount', color: '#2563eb' }],
        },
        steps: [
          `SI = (P × R × T) ÷ 100 = (${P} × ${R} × ${T}) ÷ 100 = ${fmtCur(interest, ctx)}`,
          `Total = P + SI = ${fmtCur(total, ctx)}`,
        ],
      };
    }

    case 'fin_sip_rd': {
      const monthly = num(inputs, 'monthlyInvestment', { min: 1, label: 'Monthly Investment' });
      const ratePct = num(inputs, 'rate', { min: 0, max: 100, label: 'Expected Annual Return (%)' });
      const years = num(inputs, 'years', { min: 0.25, max: 60, label: 'Duration (Years)' });
      const stepUpPct = inputs.stepUp ? num(inputs, 'stepUp', { min: 0, max: 50, defaultVal: 0, label: 'Annual Step-Up (%)' }) : 0;

      const rMonthly = ratePct / 100 / 12;
      const totalMonths = Math.round(years * 12);
      const isRD = Boolean(params.isRD);

      let value = 0;
      let invested = 0;
      let curMonthly = monthly;
      const chartData: Record<string, string | number>[] = [];

      for (let m = 1; m <= totalMonths; m++) {
        if (stepUpPct > 0 && m > 1 && (m - 1) % 12 === 0) {
          curMonthly = curMonthly * (1 + stepUpPct / 100);
        }
        invested += curMonthly;
        if (isRD) {
          // Quarterly compounding standard in Indian bank RDs approximated monthly or quarterly credit
          value = (value + curMonthly) * (1 + ratePct / 100 / 12);
        } else {
          // SIP beginning-of-month investment convention
          value = (value + curMonthly) * (1 + rMonthly);
        }
        if (m % 12 === 0 || m === totalMonths) {
          chartData.push({
            year: `Yr ${Math.ceil(m / 12)}`,
            invested: Math.round(invested),
            value: Math.round(value),
          });
        }
      }
      const gain = value - invested;
      return {
        primary: { label: 'Estimated Maturity Value', value, formatted: fmtCur(value, ctx) },
        secondary: [
          { label: 'Total Amount Invested', value: invested, formatted: fmtCur(invested, ctx) },
          { label: 'Estimated Wealth Gain', value: gain, formatted: fmtCur(gain, ctx) },
          { label: 'Absolute Return', value: invested > 0 ? (gain / invested) * 100 : 0, formatted: `${fmtNum(invested > 0 ? (gain / invested) * 100 : 0, ctx)}%` },
        ],
        chart: {
          type: 'area',
          title: 'Investment vs Corpus Growth',
          xKey: 'year',
          data: chartData,
          series: [
            { key: 'invested', label: 'Total Invested', color: '#64748b' },
            { key: 'value', label: 'Projected Value', color: '#0d9488' },
          ],
        },
        steps: [
          `Monthly rate i = ${ratePct}% ÷ 12 = ${(rMonthly * 100).toFixed(4)}%`,
          `Total installments = ${totalMonths} months`,
          `Total Invested = ${fmtCur(invested, ctx)}, Wealth Gain = ${fmtCur(gain, ctx)}, Maturity = ${fmtCur(value, ctx)}`,
        ],
      };
    }

    case 'fin_roi': {
      const invested = num(inputs, 'invested', { min: 0.01, label: 'Amount Invested' });
      const returned = num(inputs, 'returned', { min: 0, label: 'Final / Returned Value' });
      const years = inputs.years ? num(inputs, 'years', { min: 0.01, defaultVal: 1, label: 'Years' }) : 1;
      const profit = returned - invested;
      const roi = (profit / invested) * 100;
      const cagr = returned > 0 ? (Math.pow(returned / invested, 1 / years) - 1) * 100 : -100;
      return {
        primary: { label: 'Return on Investment (ROI)', value: roi, formatted: `${fmtNum(roi, ctx)}%` },
        secondary: [
          { label: 'Net Profit / Loss', value: profit, formatted: fmtCur(profit, ctx) },
          { label: 'Annualized CAGR', value: cagr, formatted: `${fmtNum(cagr, ctx)}%` },
        ],
        steps: [
          `Net Gain = ${fmtCur(returned, ctx)} - ${fmtCur(invested, ctx)} = ${fmtCur(profit, ctx)}`,
          `ROI = (${fmtCur(profit, ctx)} ÷ ${fmtCur(invested, ctx)}) × 100 = ${fmtNum(roi, ctx)}%`,
          `CAGR over ${years} yr(s) = ${fmtNum(cagr, ctx)}%`,
        ],
      };
    }

    case 'fin_retirement_fire': {
      const mode = String(params.mode || 'retirement');
      if (mode === 'fire') {
        const annualExpenses = num(inputs, 'annualExpenses', { min: 1, label: 'Annual Living Expenses' });
        const swr = num(inputs, 'withdrawalRate', { min: 1, max: 15, defaultVal: 4, label: 'Safe Withdrawal Rate (%)' }) / 100;
        const currentSavings = num(inputs, 'currentSavings', { min: 0, defaultVal: 0, label: 'Current Invested Corpus' });
        const monthlySavings = num(inputs, 'monthlySavings', { min: 0, defaultVal: 1000, label: 'Monthly Savings' });
        const annualReturn = num(inputs, 'expectedReturn', { min: 0, max: 30, defaultVal: 8, label: 'Expected Real Return (%)' }) / 100;

        const fireNumber = annualExpenses / swr;
        const leanFire = (annualExpenses * 0.75) / swr;
        const fatFire = (annualExpenses * 1.5) / swr;

        let corpus = currentSavings;
        let months = 0;
        const rM = annualReturn / 12;
        while (corpus < fireNumber && months < 1200) {
          corpus = corpus * (1 + rM) + monthlySavings;
          months++;
        }
        const yearsToFire = months / 12;
        return {
          primary: { label: 'FIRE Target Number', value: fireNumber, formatted: fmtCur(fireNumber, ctx) },
          secondary: [
            { label: 'Years to Reach FIRE', value: yearsToFire, formatted: months >= 1200 ? '100+ years' : `${fmtNum(yearsToFire, ctx)} yrs` },
            { label: 'Lean FIRE (75%)', value: leanFire, formatted: fmtCur(leanFire, ctx) },
            { label: 'Fat FIRE (150%)', value: fatFire, formatted: fmtCur(fatFire, ctx) },
          ],
          steps: [
            `FIRE Number = Annual Expenses ÷ Safe Withdrawal Rate = ${fmtCur(annualExpenses, ctx)} ÷ ${(swr * 100).toFixed(1)}% = ${fmtCur(fireNumber, ctx)}`,
            `With ${fmtCur(currentSavings, ctx)} starting corpus and ${fmtCur(monthlySavings, ctx)}/mo at ${(annualReturn * 100).toFixed(1)}% return, estimated time ≈ ${fmtNum(yearsToFire, ctx)} years.`,
          ],
        };
      }

      const currentAge = num(inputs, 'currentAge', { min: 15, max: 85, label: 'Current Age' });
      const retireAge = num(inputs, 'retireAge', { min: currentAge + 1, max: 95, label: 'Retirement Age' });
      const monthlySavings = num(inputs, 'monthlySavings', { min: 0, label: 'Monthly Savings' });
      const currentCorpus = num(inputs, 'currentCorpus', { min: 0, defaultVal: 0, label: 'Existing Savings' });
      const annualReturn = num(inputs, 'rate', { min: 0, max: 30, defaultVal: 9, label: 'Annual Return (%)' }) / 100;
      const inflation = num(inputs, 'inflation', { min: 0, max: 20, defaultVal: 4, label: 'Inflation (%)' }) / 100;

      const years = retireAge - currentAge;
      const rM = annualReturn / 12;
      let fv = currentCorpus;
      const chartData: Record<string, string | number>[] = [];
      for (let y = 1; y <= years; y++) {
        for (let m = 0; m < 12; m++) {
          fv = (fv + monthlySavings) * (1 + rM);
        }
        chartData.push({ age: `Age ${currentAge + y}`, corpus: Math.round(fv) });
      }
      const realValue = fv / Math.pow(1 + inflation, years);
      return {
        primary: { label: 'Projected Retirement Corpus', value: fv, formatted: fmtCur(fv, ctx) },
        secondary: [
          { label: 'Inflation-Adjusted (Today’s Money)', value: realValue, formatted: fmtCur(realValue, ctx) },
          { label: 'Total Contributed', value: currentCorpus + monthlySavings * 12 * years, formatted: fmtCur(currentCorpus + monthlySavings * 12 * years, ctx) },
          { label: '4% Annual Withdrawal (Nominal)', value: fv * 0.04, formatted: fmtCur(fv * 0.04, ctx) },
        ],
        chart: {
          type: 'area',
          title: 'Retirement Corpus Projection',
          xKey: 'age',
          data: chartData,
          series: [{ key: 'corpus', label: 'Corpus', color: '#2563eb' }],
        },
        steps: [
          `Investment horizon = ${retireAge} - ${currentAge} = ${years} years`,
          `Nominal corpus at age ${retireAge} = ${fmtCur(fv, ctx)}`,
          `Discounted at ${(inflation * 100).toFixed(1)}% inflation = ${fmtCur(realValue, ctx)} in today's purchasing power`,
        ],
      };
    }

    case 'fin_inflation': {
      const amount = num(inputs, 'amount', { min: 0, label: 'Amount' });
      const rate = num(inputs, 'rate', { min: -20, max: 100, label: 'Annual Inflation Rate (%)' }) / 100;
      const years = num(inputs, 'years', { min: 0, max: 100, label: 'Years' });
      const mode = String(params.mode || 'future_cost');
      const futureCost = amount * Math.pow(1 + rate, years);
      const purchasingPower = amount / Math.pow(1 + rate, years);

      const primary =
        mode === 'purchasing_power'
          ? { label: 'Purchasing Power in Today’s Value', value: purchasingPower, formatted: fmtCur(purchasingPower, ctx) }
          : { label: 'Inflation-Adjusted Future Cost', value: futureCost, formatted: fmtCur(futureCost, ctx) };
      return {
        primary,
        secondary: [
          { label: 'Future Equivalent Cost', value: futureCost, formatted: fmtCur(futureCost, ctx) },
          { label: 'Future Purchasing Power of Current Sum', value: purchasingPower, formatted: fmtCur(purchasingPower, ctx) },
          { label: 'Cumulative Inflation', value: (Math.pow(1 + rate, years) - 1) * 100, formatted: `${fmtNum((Math.pow(1 + rate, years) - 1) * 100, ctx)}%` },
        ],
        steps: [
          `Future Cost = ${fmtCur(amount, ctx)} × (1 + ${rate})^${years} = ${fmtCur(futureCost, ctx)}`,
          `Purchasing Power = ${fmtCur(amount, ctx)} ÷ (1 + ${rate})^${years} = ${fmtCur(purchasingPower, ctx)}`,
        ],
      };
    }

    case 'fin_real_return': {
      const nominal = num(inputs, 'nominalRate', { min: -50, max: 200, label: 'Nominal Return (%)' }) / 100;
      const inflation = num(inputs, 'inflationRate', { min: -20, max: 100, label: 'Inflation Rate (%)' }) / 100;
      const taxRate = inputs.taxRate ? num(inputs, 'taxRate', { min: 0, max: 80, defaultVal: 0, label: 'Tax Rate on Gains (%)' }) / 100 : 0;
      const postTaxNominal = nominal * (1 - taxRate);
      const realReturn = ((1 + postTaxNominal) / (1 + inflation) - 1) * 100;
      return {
        primary: { label: 'Real Rate of Return', value: realReturn, formatted: `${fmtNum(realReturn, ctx)}%` },
        secondary: [
          { label: 'Post-Tax Nominal Return', value: postTaxNominal * 100, formatted: `${fmtNum(postTaxNominal * 100, ctx)}%` },
          { label: 'Fisher Approximation (Nom - Inf)', value: (postTaxNominal - inflation) * 100, formatted: `${fmtNum((postTaxNominal - inflation) * 100, ctx)}%` },
        ],
        steps: [
          `Fisher Equation: ((1 + ${(postTaxNominal * 100).toFixed(2)}%) ÷ (1 + ${(inflation * 100).toFixed(2)}%)) - 1 = ${fmtNum(realReturn, ctx)}%`,
        ],
      };
    }

    case 'fin_rate_solve': {
      const mode = String(params.mode || 'interest_rate');
      if (mode === 'rule_72') {
        const rate = num(inputs, 'rate', { min: 0.01, max: 100, label: 'Annual Return Rate (%)' });
        const rule72 = 72 / rate;
        const exact = Math.log(2) / Math.log(1 + rate / 100);
        return {
          primary: { label: 'Years to Double (Rule of 72)', value: rule72, formatted: `${fmtNum(rule72, ctx)} years` },
          secondary: [
            { label: 'Exact Compounding Time', value: exact, formatted: `${fmtNum(exact, ctx)} years` },
            { label: 'Rule of 70 (Continuous)', value: 70 / rate, formatted: `${fmtNum(70 / rate, ctx)} years` },
          ],
          steps: [`72 ÷ ${rate}% = ${fmtNum(rule72, ctx)} years (Exact log formula = ${fmtNum(exact, ctx)} years)`],
        };
      }
      if (mode === 'apy_apr') {
        const rate = num(inputs, 'rate', { min: 0, max: 200, label: 'Rate (%)' }) / 100;
        const comp = Number(str(inputs, 'compounding', '12'));
        const apy = (Math.pow(1 + rate / comp, comp) - 1) * 100;
        const aprFromApy = comp * (Math.pow(1 + rate, 1 / comp) - 1) * 100;
        const isAprToApy = String(params.direction || 'apr_to_apy') === 'apr_to_apy';
        const primaryVal = isAprToApy ? apy : aprFromApy;
        return {
          primary: { label: isAprToApy ? 'Effective Annual Yield (APY)' : 'Nominal Annual Rate (APR)', value: primaryVal, formatted: `${fmtNum(primaryVal, ctx)}%` },
          secondary: [
            { label: 'Compounding Periods/Yr', value: comp, formatted: String(comp) },
            { label: 'Monthly Equivalent Rate', value: (primaryVal / 12), formatted: `${fmtNum(primaryVal / 12, ctx)}%` },
          ],
          steps: [
            isAprToApy
              ? `APY = (1 + ${rate}/${comp})^${comp} - 1 = ${fmtNum(apy, ctx)}%`
              : `APR = ${comp} × ((1 + ${rate})^(1/${comp}) - 1) = ${fmtNum(aprFromApy, ctx)}%`,
          ],
        };
      }
      // Solve for CAGR / rate
      const pv = num(inputs, 'presentValue', { min: 0.01, label: 'Starting Value' });
      const fv = num(inputs, 'futureValue', { min: 0.01, label: 'Ending Value' });
      const years = num(inputs, 'years', { min: 0.01, label: 'Years' });
      const rate = (Math.pow(fv / pv, 1 / years) - 1) * 100;
      return {
        primary: { label: 'Required Annual Rate', value: rate, formatted: `${fmtNum(rate, ctx)}%` },
        secondary: [
          { label: 'Total Growth', value: ((fv - pv) / pv) * 100, formatted: `${fmtNum(((fv - pv) / pv) * 100, ctx)}%` },
        ],
        steps: [`r = (${fv} ÷ ${pv})^(1/${years}) - 1 = ${fmtNum(rate, ctx)}%`],
      };
    }

    case 'fin_currency': {
      const amount = num(inputs, 'amount', { min: 0, label: 'Amount' });
      const from = (str(inputs, 'fromCurrency', 'USD') as CurrencyCode);
      const to = (str(inputs, 'toCurrency', 'INR') as CurrencyCode);
      const customRate = inputs.customRate !== undefined && inputs.customRate !== ''
        ? num(inputs, 'customRate', { min: 0.000001, label: 'Custom Exchange Rate' })
        : null;

      const fromCfg = CURRENCIES[from] ?? CURRENCIES.USD;
      const toCfg = CURRENCIES[to] ?? CURRENCIES.INR;
      const indicativeRate = toCfg.fallbackRatePerUsd / fromCfg.fallbackRatePerUsd;
      const rate = customRate ?? indicativeRate;
      const converted = amount * rate;

      return {
        primary: { label: `Converted (${to})`, value: converted, formatted: `${toCfg.symbol}${fmtNum(converted, ctx)}` },
        secondary: [
          { label: 'Applied Rate', value: rate, formatted: `1 ${from} = ${fmtNum(rate, { ...ctx, precision: 4 })} ${to}` },
          { label: 'Inverse Rate', value: 1 / rate, formatted: `1 ${to} = ${fmtNum(1 / rate, { ...ctx, precision: 4 })} ${from}` },
          { label: 'Rate Source', value: customRate ? 'User Custom Rate' : 'Indicative Reference Rate', formatted: customRate ? 'Manual Input' : 'Indicative Fallback (Enter bank rate for exact quote)' },
        ],
        steps: [
          `${fmtNum(amount, ctx)} ${from} × ${fmtNum(rate, { ...ctx, precision: 4 })} = ${fmtNum(converted, ctx)} ${to}`,
          'Note: No hidden FX conversion is assumed; override the exchange rate field with your bank or live quote anytime.',
        ],
      };
    }

    case 'fin_stock_average': {
      const items = rows(inputs, 'purchases');
      if (items.length === 0) throw new CalculationError('Add at least one buy tranche.');
      let totalShares = 0;
      let totalCost = 0;
      items.forEach((r, idx) => {
        const qty = Number(r.shares ?? 0);
        const price = Number(r.price ?? 0);
        if (!Number.isFinite(qty) || qty <= 0) throw new CalculationError(`Row ${idx + 1} shares must be > 0.`);
        if (!Number.isFinite(price) || price < 0) throw new CalculationError(`Row ${idx + 1} price must be >= 0.`);
        totalShares += qty;
        totalCost += qty * price;
      });
      const avgPrice = totalCost / totalShares;
      return {
        primary: { label: 'Average Buy Price', value: avgPrice, formatted: fmtCur(avgPrice, ctx) },
        secondary: [
          { label: 'Total Shares', value: totalShares, formatted: fmtNum(totalShares, ctx) },
          { label: 'Total Capital Invested', value: totalCost, formatted: fmtCur(totalCost, ctx) },
        ],
        steps: [`Average Price = ${fmtCur(totalCost, ctx)} ÷ ${fmtNum(totalShares, ctx)} shares = ${fmtCur(avgPrice, ctx)}`],
      };
    }

    case 'fin_dividend': {
      const sharePrice = num(inputs, 'sharePrice', { min: 0.01, label: 'Share Price' });
      const annualDividend = num(inputs, 'annualDividend', { min: 0, label: 'Annual Dividend per Share' });
      const shares = inputs.shares !== undefined ? num(inputs, 'shares', { min: 0, defaultVal: 100, label: 'Number of Shares' }) : 100;
      const divYield = (annualDividend / sharePrice) * 100;
      const annualIncome = annualDividend * shares;
      const mode = String(params.mode || 'yield');
      return {
        primary:
          mode === 'income'
            ? { label: 'Annual Dividend Income', value: annualIncome, formatted: fmtCur(annualIncome, ctx) }
            : { label: 'Dividend Yield', value: divYield, formatted: `${fmtNum(divYield, ctx)}%` },
        secondary: [
          { label: 'Dividend Yield', value: divYield, formatted: `${fmtNum(divYield, ctx)}%` },
          { label: 'Annual Income', value: annualIncome, formatted: fmtCur(annualIncome, ctx) },
          { label: 'Monthly Average', value: annualIncome / 12, formatted: fmtCur(annualIncome / 12, ctx) },
          { label: 'Quarterly Average', value: annualIncome / 4, formatted: fmtCur(annualIncome / 4, ctx) },
        ],
        steps: [
          `Dividend Yield = (${annualDividend} ÷ ${sharePrice}) × 100 = ${fmtNum(divYield, ctx)}%`,
          `Annual Income = ${annualDividend} × ${shares} shares = ${fmtCur(annualIncome, ctx)}`,
        ],
      };
    }

    case 'fin_portfolio': {
      const items = rows(inputs, 'assets');
      if (items.length === 0) throw new CalculationError('Add at least one asset class.');
      let total = 0;
      let weightedReturn = 0;
      items.forEach((a, i) => {
        const val = Number(a.amount ?? 0);
        const expRet = Number(a.expectedReturn ?? 8);
        if (!Number.isFinite(val) || val < 0) throw new CalculationError(`Amount in row ${i + 1} must be >= 0.`);
        total += val;
        weightedReturn += val * expRet;
      });
      if (total <= 0) throw new CalculationError('Total portfolio value must be greater than 0.');
      const blendedReturn = weightedReturn / total;
      return {
        primary: { label: 'Total Portfolio Value', value: total, formatted: fmtCur(total, ctx) },
        secondary: [
          { label: 'Weighted Expected Return', value: blendedReturn, formatted: `${fmtNum(blendedReturn, ctx)}%` },
          { label: 'Asset Classes', value: items.length, formatted: String(items.length) },
        ],
        chart: {
          type: 'pie',
          title: 'Portfolio Allocation',
          xKey: 'name',
          data: items.map((a, i) => ({ name: String(a.name || `Asset ${i + 1}`), value: Number(a.amount ?? 0) })),
          series: [{ key: 'value', label: 'Value', color: '#2563eb' }],
        },
        table: {
          title: 'Allocation Breakdown',
          columns: [
            { key: 'name', label: 'Asset' },
            { key: 'amount', label: 'Amount', align: 'right' },
            { key: 'share', label: 'Weight %', align: 'right' },
          ],
          rows: items.map((a, i) => {
            const v = Number(a.amount ?? 0);
            return {
              name: String(a.name || `Asset ${i + 1}`),
              amount: fmtCur(v, ctx),
              share: `${fmtNum((v / total) * 100, ctx)}%`,
            };
          }),
        },
        steps: [`Total Portfolio = ${fmtCur(total, ctx)}, Blended Expected Return = ${fmtNum(blendedReturn, ctx)}%`],
      };
    }

    case 'fin_risk_reward': {
      const entry = num(inputs, 'entryPrice', { min: 0.0001, label: 'Entry Price' });
      const stop = num(inputs, 'stopLoss', { min: 0, label: 'Stop Loss Price' });
      const target = num(inputs, 'targetPrice', { min: 0.0001, label: 'Target Price' });
      const risk = Math.abs(entry - stop);
      const reward = Math.abs(target - entry);
      if (risk <= 0) throw new CalculationError('Stop loss cannot equal entry price.');
      const ratio = reward / risk;
      const breakEvenWinRate = (1 / (1 + ratio)) * 100;
      return {
        primary: { label: 'Reward-to-Risk Ratio', value: ratio, formatted: `1 : ${fmtNum(ratio, ctx)}` },
        secondary: [
          { label: 'Risk per Unit', value: risk, formatted: fmtCur(risk, ctx) },
          { label: 'Potential Reward per Unit', value: reward, formatted: fmtCur(reward, ctx) },
          { label: 'Breakeven Win Rate', value: breakEvenWinRate, formatted: `${fmtNum(breakEvenWinRate, ctx)}%` },
        ],
        steps: [
          `Risk = |${entry} - ${stop}| = ${fmtNum(risk, ctx)}`,
          `Reward = |${target} - ${entry}| = ${fmtNum(reward, ctx)}`,
          `Ratio = 1 : ${fmtNum(ratio, ctx)} (Minimum win rate to break even = ${fmtNum(breakEvenWinRate, ctx)}%)`,
        ],
      };
    }

    case 'fin_net_worth_budget': {
      const mode = String(params.mode || 'net_worth');
      if (mode === 'net_worth') {
        const assets = num(inputs, 'cash', { min: 0, defaultVal: 0, label: 'Cash & Bank' }) +
          num(inputs, 'investments', { min: 0, defaultVal: 0, label: 'Investments' }) +
          num(inputs, 'property', { min: 0, defaultVal: 0, label: 'Real Estate & Property' }) +
          num(inputs, 'otherAssets', { min: 0, defaultVal: 0, label: 'Other Assets' });
        const liabilities = num(inputs, 'mortgage', { min: 0, defaultVal: 0, label: 'Mortgage / Home Loan' }) +
          num(inputs, 'loans', { min: 0, defaultVal: 0, label: 'Other Loans & Credit Cards' });
        const netWorth = assets - liabilities;
        return {
          primary: { label: 'Net Worth', value: netWorth, formatted: fmtCur(netWorth, ctx) },
          secondary: [
            { label: 'Total Assets', value: assets, formatted: fmtCur(assets, ctx) },
            { label: 'Total Liabilities', value: liabilities, formatted: fmtCur(liabilities, ctx) },
            { label: 'Debt-to-Asset Ratio', value: assets > 0 ? (liabilities / assets) * 100 : 0, formatted: `${fmtNum(assets > 0 ? (liabilities / assets) * 100 : 0, ctx)}%` },
          ],
          steps: [`Net Worth = Total Assets (${fmtCur(assets, ctx)}) - Total Liabilities (${fmtCur(liabilities, ctx)}) = ${fmtCur(netWorth, ctx)}`],
        };
      }
      if (mode === 'emergency_fund') {
        const monthlyExpense = num(inputs, 'monthlyExpenses', { min: 1, label: 'Essential Monthly Expenses' });
        const months = num(inputs, 'months', { min: 1, max: 36, defaultVal: 6, label: 'Coverage Months' });
        const currentSaved = num(inputs, 'currentSaved', { min: 0, defaultVal: 0, label: 'Current Emergency Savings' });
        const target = monthlyExpense * months;
        const gap = Math.max(0, target - currentSaved);
        return {
          primary: { label: 'Target Emergency Fund', value: target, formatted: fmtCur(target, ctx) },
          secondary: [
            { label: 'Additional Amount Needed', value: gap, formatted: fmtCur(gap, ctx) },
            { label: '3-Month Minimum', value: monthlyExpense * 3, formatted: fmtCur(monthlyExpense * 3, ctx) },
            { label: '12-Month Conservative', value: monthlyExpense * 12, formatted: fmtCur(monthlyExpense * 12, ctx) },
          ],
          steps: [`Target = ${fmtCur(monthlyExpense, ctx)} × ${months} months = ${fmtCur(target, ctx)}`],
        };
      }
      if (mode === 'savings_goal') {
        const goal = num(inputs, 'goalAmount', { min: 1, label: 'Target Goal Amount' });
        const current = num(inputs, 'currentSavings', { min: 0, defaultVal: 0, label: 'Starting Savings' });
        const years = num(inputs, 'years', { min: 0.1, max: 60, label: 'Time Horizon (Years)' });
        const rate = num(inputs, 'rate', { min: 0, max: 40, defaultVal: 6, label: 'Expected Annual Return (%)' }) / 100;
        const months = Math.round(years * 12);
        const rM = rate / 12;
        const fvCurrent = current * Math.pow(1 + rM, months);
        const shortfall = Math.max(0, goal - fvCurrent);
        const monthlyReq = shortfall === 0 ? 0 : rM === 0 ? shortfall / months : (shortfall * rM) / (Math.pow(1 + rM, months) - 1);
        return {
          primary: { label: 'Required Monthly Savings', value: monthlyReq, formatted: fmtCur(monthlyReq, ctx) },
          secondary: [
            { label: 'Target Goal', value: goal, formatted: fmtCur(goal, ctx) },
            { label: 'Future Value of Existing Savings', value: fvCurrent, formatted: fmtCur(fvCurrent, ctx) },
          ],
          steps: [
            `Existing ${fmtCur(current, ctx)} grows to ${fmtCur(fvCurrent, ctx)} in ${years} years`,
            `Required monthly deposit to cover ${fmtCur(shortfall, ctx)} shortfall = ${fmtCur(monthlyReq, ctx)}/month`,
          ],
        };
      }
      // Personal budget / cash flow / purchasing budget
      const income = num(inputs, 'income', { min: 0, label: 'Monthly Net Income' });
      const needs = num(inputs, 'needs', { min: 0, defaultVal: 0, label: 'Needs / Fixed Costs' });
      const wants = num(inputs, 'wants', { min: 0, defaultVal: 0, label: 'Wants / Discretionary' });
      const debt = num(inputs, 'debt', { min: 0, defaultVal: 0, label: 'Debt Payments' });
      const totalOut = needs + wants + debt;
      const surplus = income - totalOut;
      const savingsRate = income > 0 ? (surplus / income) * 100 : 0;
      return {
        primary: { label: 'Monthly Cash Flow / Savings', value: surplus, formatted: fmtCur(surplus, ctx) },
        secondary: [
          { label: 'Total Outflows', value: totalOut, formatted: fmtCur(totalOut, ctx) },
          { label: 'Savings Rate', value: savingsRate, formatted: `${fmtNum(savingsRate, ctx)}%` },
          { label: '50/30/20 Savings Target', value: income * 0.2, formatted: fmtCur(income * 0.2, ctx) },
        ],
        chart: {
          type: 'pie',
          title: 'Monthly Cash Allocation',
          xKey: 'name',
          data: [
            { name: 'Needs', value: needs },
            { name: 'Wants', value: wants },
            { name: 'Debt', value: debt },
            { name: 'Surplus', value: Math.max(0, surplus) },
          ],
          series: [{ key: 'value', label: 'Amount', color: '#2563eb' }],
        },
        steps: [`Net Cash Flow = ${fmtCur(income, ctx)} - ${fmtCur(totalOut, ctx)} = ${fmtCur(surplus, ctx)}`],
      };
    }

    case 'fin_ratios': {
      const mode = String(params.mode || 'dti');
      if (mode === 'dti') {
        const debt = num(inputs, 'monthlyDebt', { min: 0, label: 'Total Monthly Debt Payments' });
        const income = num(inputs, 'grossIncome', { min: 1, label: 'Gross Monthly Income' });
        const dti = (debt / income) * 100;
        const status = dti <= 20 ? 'Low Risk' : dti <= 36 ? 'Healthy' : dti <= 43 ? 'Borderline' : 'High Debt Burden';
        return {
          primary: { label: 'Debt-to-Income (DTI)', value: dti, formatted: `${fmtNum(dti, ctx)}%`, badge: status },
          secondary: [
            { label: 'Monthly Debt', value: debt, formatted: fmtCur(debt, ctx) },
            { label: 'Remaining Gross Income', value: Math.max(0, income - debt), formatted: fmtCur(Math.max(0, income - debt), ctx) },
          ],
          steps: [`DTI = (${fmtCur(debt, ctx)} ÷ ${fmtCur(income, ctx)}) × 100 = ${fmtNum(dti, ctx)}%`],
        };
      }
      if (mode === 'credit_util') {
        const balance = num(inputs, 'balance', { min: 0, label: 'Total Card Balances' });
        const limit = num(inputs, 'creditLimit', { min: 1, label: 'Total Credit Limit' });
        const util = (balance / limit) * 100;
        const status = util <= 10 ? 'Excellent (<10%)' : util <= 30 ? 'Good (<30%)' : 'High (>30%)';
        return {
          primary: { label: 'Credit Utilization Ratio', value: util, formatted: `${fmtNum(util, ctx)}%`, badge: status },
          secondary: [
            { label: 'Available Credit', value: Math.max(0, limit - balance), formatted: fmtCur(Math.max(0, limit - balance), ctx) },
            { label: '30% Target Max Balance', value: limit * 0.3, formatted: fmtCur(limit * 0.3, ctx) },
          ],
          steps: [`Utilization = (${fmtCur(balance, ctx)} ÷ ${fmtCur(limit, ctx)}) × 100 = ${fmtNum(util, ctx)}%`],
        };
      }
      // Capital gains / Taxable income
      if (mode === 'capital_gains') {
        const buyPrice = num(inputs, 'buyPrice', { min: 0, label: 'Purchase Cost' });
        const sellPrice = num(inputs, 'sellPrice', { min: 0, label: 'Sale Proceeds' });
        const expenses = num(inputs, 'expenses', { min: 0, defaultVal: 0, label: 'Brokerage / Transfer Costs' });
        const taxRate = num(inputs, 'taxRate', { min: 0, max: 60, defaultVal: 15, label: 'Capital Gains Tax Rate (%)' }) / 100;
        const gain = sellPrice - buyPrice - expenses;
        const tax = gain > 0 ? gain * taxRate : 0;
        const netGain = gain - tax;
        return {
          primary: { label: 'Net After-Tax Gain', value: netGain, formatted: fmtCur(netGain, ctx) },
          secondary: [
            { label: 'Gross Capital Gain', value: gain, formatted: fmtCur(gain, ctx) },
            { label: 'Estimated Tax', value: tax, formatted: fmtCur(tax, ctx) },
          ],
          steps: [
            `Capital Gain = ${fmtCur(sellPrice, ctx)} - ${fmtCur(buyPrice, ctx)} - ${fmtCur(expenses, ctx)} = ${fmtCur(gain, ctx)}`,
            `Estimated Tax = ${fmtCur(tax, ctx)}, Net Gain = ${fmtCur(netGain, ctx)}`,
          ],
        };
      }
      // Taxable income
      const gross = num(inputs, 'grossIncome', { min: 0, label: 'Gross Annual Income' });
      const deductions = num(inputs, 'deductions', { min: 0, defaultVal: 0, label: 'Eligible Deductions' });
      const taxable = Math.max(0, gross - deductions);
      return {
        primary: { label: 'Taxable Income', value: taxable, formatted: fmtCur(taxable, ctx) },
        secondary: [
          { label: 'Gross Income', value: gross, formatted: fmtCur(gross, ctx) },
          { label: 'Deductions Applied', value: deductions, formatted: fmtCur(deductions, ctx) },
        ],
        steps: [`Taxable Income = max(0, ${fmtCur(gross, ctx)} - ${fmtCur(deductions, ctx)}) = ${fmtCur(taxable, ctx)}`],
      };
    }

    case 'fin_tip_split': {
      const bill = num(inputs, 'billAmount', { min: 0, label: 'Bill Amount' });
      const tipPct = num(inputs, 'tipPercent', { min: 0, max: 100, defaultVal: 15, label: 'Tip (%)' });
      const people = num(inputs, 'people', { min: 1, max: 200, defaultVal: 2, label: 'Number of People' });
      const tip = (bill * tipPct) / 100;
      const total = bill + tip;
      const perPerson = total / people;
      const isSplit = String(params.mode || 'tip') === 'split';
      return {
        primary: isSplit
          ? { label: 'Amount Per Person', value: perPerson, formatted: fmtCur(perPerson, ctx) }
          : { label: 'Total With Tip', value: total, formatted: fmtCur(total, ctx) },
        secondary: [
          { label: 'Tip Amount', value: tip, formatted: fmtCur(tip, ctx) },
          { label: 'Total Bill', value: total, formatted: fmtCur(total, ctx) },
          { label: 'Per Person', value: perPerson, formatted: fmtCur(perPerson, ctx) },
        ],
        steps: [
          `Tip = ${fmtCur(bill, ctx)} × ${tipPct}% = ${fmtCur(tip, ctx)}`,
          `Total = ${fmtCur(total, ctx)}, Split ${people} ways = ${fmtCur(perPerson, ctx)}/person`,
        ],
      };
    }

    case 'fin_tvm': {
      // FV, PV, Annuity
      const mode = String(params.mode || 'fv');
      const rate = num(inputs, 'rate', { min: 0, max: 100, label: 'Annual Discount / Interest Rate (%)' }) / 100;
      const years = num(inputs, 'years', { min: 0.1, max: 100, label: 'Years' });
      const comp = Number(str(inputs, 'compounding', '1'));
      const n = years * comp;
      const r = rate / comp;

      if (mode === 'pv') {
        const fv = num(inputs, 'futureValue', { min: 0, label: 'Future Value' });
        const pv = fv / Math.pow(1 + r, n);
        return {
          primary: { label: 'Present Value', value: pv, formatted: fmtCur(pv, ctx) },
          secondary: [
            { label: 'Future Value', value: fv, formatted: fmtCur(fv, ctx) },
            { label: 'Discount Factor', value: 1 / Math.pow(1 + r, n), formatted: fmtNum(1 / Math.pow(1 + r, n), { ...ctx, precision: 4 }) },
          ],
          steps: [`PV = ${fmtCur(fv, ctx)} ÷ (1 + ${r.toFixed(6)})^${n} = ${fmtCur(pv, ctx)}`],
        };
      }
      if (mode === 'annuity') {
        const pmt = num(inputs, 'payment', { min: 0, label: 'Periodic Payment' });
        const timing = str(inputs, 'timing', 'ordinary');
        const mult = timing === 'due' ? 1 + r : 1;
        const fv = r === 0 ? pmt * n : pmt * ((Math.pow(1 + r, n) - 1) / r) * mult;
        const pv = r === 0 ? pmt * n : pmt * ((1 - Math.pow(1 + r, -n)) / r) * mult;
        return {
          primary: { label: 'Annuity Future Value', value: fv, formatted: fmtCur(fv, ctx) },
          secondary: [
            { label: 'Annuity Present Value', value: pv, formatted: fmtCur(pv, ctx) },
            { label: 'Total Payments', value: pmt * n, formatted: fmtCur(pmt * n, ctx) },
          ],
          steps: [`Ordinary/Due Annuity over ${n} periods at ${(r * 100).toFixed(3)}%/period: FV = ${fmtCur(fv, ctx)}, PV = ${fmtCur(pv, ctx)}`],
        };
      }
      const pv = num(inputs, 'presentValue', { min: 0, label: 'Present Value' });
      const fv = pv * Math.pow(1 + r, n);
      return {
        primary: { label: 'Future Value', value: fv, formatted: fmtCur(fv, ctx) },
        secondary: [
          { label: 'Total Interest Growth', value: fv - pv, formatted: fmtCur(fv - pv, ctx) },
        ],
        steps: [`FV = ${fmtCur(pv, ctx)} × (1 + ${r.toFixed(6)})^${n} = ${fmtCur(fv, ctx)}`],
      };
    }

    default:
      throw new CalculationError(`Unknown finance engine: ${engineId}`);
  }
}
