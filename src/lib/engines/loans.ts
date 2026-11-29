import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { CalculationError, fmtCur, fmtNum, num, str } from './helpers';

function computeEmi(principal: number, annualRatePct: number, months: number): number {
  if (months <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / months;
  const factor = Math.pow(1 + r, months);
  return (principal * r * factor) / (factor - 1);
}

export function runLoanEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'loan_emi': {
      const mode = String(params.mode || 'standard');
      const price = inputs.propertyPrice !== undefined ? num(inputs, 'propertyPrice', { min: 1, label: 'Asset / Property Price' }) : 0;
      const downPct = inputs.downPaymentPercent !== undefined ? num(inputs, 'downPaymentPercent', { min: 0, max: 95, defaultVal: 20, label: 'Down Payment (%)' }) : 0;
      const principal =
        inputs.principal !== undefined
          ? num(inputs, 'principal', { min: 1, label: 'Loan Amount' })
          : Math.max(1, price * (1 - downPct / 100));

      const annualRate = num(inputs, 'rate', { min: 0, max: 60, label: 'Interest Rate (% p.a.)' });
      const tenureYears = inputs.years !== undefined
        ? num(inputs, 'years', { min: 0.1, max: 50, label: 'Tenure (Years)' })
        : num(inputs, 'months', { min: 1, max: 600, label: 'Tenure (Months)' }) / 12;
      const months = Math.round(tenureYears * 12);

      const extraMonthly = inputs.extraMonthly !== undefined ? num(inputs, 'extraMonthly', { min: 0, defaultVal: 0, label: 'Extra Monthly Prepayment' }) : 0;
      const freqPerYear = Number(str(inputs, 'frequency', '12'));

      if (mode === 'interest_only') {
        const monthlyIO = (principal * (annualRate / 100)) / 12;
        const totalIO = monthlyIO * months;
        return {
          primary: { label: 'Interest-Only Monthly Payment', value: monthlyIO, formatted: fmtCur(monthlyIO, ctx) },
          secondary: [
            { label: 'Total Interest Over Term', value: totalIO, formatted: fmtCur(totalIO, ctx) },
            { label: 'Balloon Principal Due at End', value: principal, formatted: fmtCur(principal, ctx) },
          ],
          steps: [`Monthly Interest = (${fmtCur(principal, ctx)} × ${annualRate}%) ÷ 12 = ${fmtCur(monthlyIO, ctx)}`],
        };
      }

      const baseEmi = computeEmi(principal, annualRate, months);
      const rMonthly = annualRate / 100 / 12;

      // Full amortization schedule (with optional prepayment)
      let bal = principal;
      let totalInterest = 0;
      let totalPaid = 0;
      let actualMonths = 0;
      const yearlyRows: Record<string, string | number>[] = [];
      const chartData: Record<string, string | number>[] = [];

      let yrPrincipal = 0;
      let yrInterest = 0;

      for (let m = 1; m <= months && bal > 0.005; m++) {
        const interest = bal * rMonthly;
        const scheduledPmt = Math.min(bal + interest, baseEmi + extraMonthly);
        const principalPaid = Math.max(0, scheduledPmt - interest);
        bal = Math.max(0, bal - principalPaid);
        totalInterest += interest;
        totalPaid += scheduledPmt;
        yrPrincipal += principalPaid;
        yrInterest += interest;
        actualMonths = m;

        if (m % 12 === 0 || bal <= 0.005 || m === months) {
          const yr = Math.ceil(m / 12);
          yearlyRows.push({
            year: `Year ${yr}`,
            principal: fmtCur(yrPrincipal, ctx),
            interest: fmtCur(yrInterest, ctx),
            balance: fmtCur(bal, ctx),
          });
          chartData.push({
            year: `Yr ${yr}`,
            principal: Math.round(yrPrincipal),
            interest: Math.round(yrInterest),
          });
          yrPrincipal = 0;
          yrInterest = 0;
        }
      }

      const baseTotalInterest = baseEmi * months - principal;
      const interestSaved = Math.max(0, baseTotalInterest - totalInterest);
      const monthsSaved = Math.max(0, months - actualMonths);

      // Frequency adjustment (biweekly = 26, weekly = 52)
      const periodicPayment = freqPerYear === 12 ? baseEmi : (baseEmi * 12) / freqPerYear;
      const primaryMetric =
        mode === 'prepayment'
          ? { label: 'Total Interest Saved', value: interestSaved, formatted: fmtCur(interestSaved, ctx) }
          : mode === 'total_interest'
          ? { label: 'Total Interest Payable', value: totalInterest, formatted: fmtCur(totalInterest, ctx) }
          : mode === 'frequency'
          ? { label: `Payment (${freqPerYear}× / year)`, value: periodicPayment, formatted: fmtCur(periodicPayment, ctx) }
          : { label: 'Monthly EMI / Payment', value: baseEmi, formatted: fmtCur(baseEmi, ctx) };

      return {
        primary: primaryMetric,
        secondary: [
          { label: 'Loan Principal', value: principal, formatted: fmtCur(principal, ctx) },
          { label: 'Monthly Payment', value: baseEmi, formatted: fmtCur(baseEmi, ctx) },
          { label: 'Total Interest Payable', value: totalInterest, formatted: fmtCur(totalInterest, ctx) },
          { label: 'Total Amount Payable', value: totalPaid, formatted: fmtCur(totalPaid, ctx) },
          ...(extraMonthly > 0
            ? [
                { label: 'Interest Saved by Prepayment', value: interestSaved, formatted: fmtCur(interestSaved, ctx) },
                { label: 'Tenure Reduced By', value: monthsSaved, formatted: `${monthsSaved} months` },
              ]
            : []),
        ],
        chart: {
          type: 'bar',
          title: 'Annual Principal vs Interest Breakdown',
          xKey: 'year',
          data: chartData,
          series: [
            { key: 'principal', label: 'Principal Paid', color: '#2563eb' },
            { key: 'interest', label: 'Interest Paid', color: '#f59e0b' },
          ],
        },
        table: {
          title: 'Annual Loan Amortization Schedule',
          columns: [
            { key: 'year', label: 'Year' },
            { key: 'principal', label: 'Principal Paid', align: 'right' },
            { key: 'interest', label: 'Interest Paid', align: 'right' },
            { key: 'balance', label: 'Ending Balance', align: 'right' },
          ],
          rows: yearlyRows,
        },
        steps: [
          `Principal P = ${fmtCur(principal, ctx)}, Monthly Rate r = ${annualRate}% ÷ 12 = ${(rMonthly * 100).toFixed(4)}%, Term n = ${months} months`,
          `EMI = P × r × (1+r)^n ÷ ((1+r)^n - 1) = ${fmtCur(baseEmi, ctx)}`,
          `Total Interest = ${fmtCur(totalInterest, ctx)}, Total Payable = ${fmtCur(totalPaid, ctx)}`,
        ],
      };
    }

    case 'loan_affordability': {
      const monthlyIncome = num(inputs, 'monthlyIncome', { min: 1, label: 'Gross Monthly Income' });
      const existingDebt = num(inputs, 'existingDebt', { min: 0, defaultVal: 0, label: 'Existing Monthly EMIs / Debt' });
      const maxDtiPct = num(inputs, 'maxDti', { min: 10, max: 75, defaultVal: 40, label: 'Max EMI-to-Income Ratio (%)' });
      const rate = num(inputs, 'rate', { min: 0, max: 40, label: 'Interest Rate (% p.a.)' });
      const years = num(inputs, 'years', { min: 1, max: 40, label: 'Tenure (Years)' });
      const downPayment = inputs.downPayment !== undefined ? num(inputs, 'downPayment', { min: 0, defaultVal: 0, label: 'Down Payment' }) : 0;

      const maxEmi = Math.max(0, monthlyIncome * (maxDtiPct / 100) - existingDebt);
      const r = rate / 100 / 12;
      const n = Math.round(years * 12);
      const maxLoan = r === 0 ? maxEmi * n : maxEmi * ((Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n)));
      const maxAssetPrice = maxLoan + downPayment;

      return {
        primary: { label: 'Maximum Eligible Loan', value: maxLoan, formatted: fmtCur(maxLoan, ctx) },
        secondary: [
          { label: 'Max Affordable Asset Price', value: maxAssetPrice, formatted: fmtCur(maxAssetPrice, ctx) },
          { label: 'Max Affordable Monthly EMI', value: maxEmi, formatted: fmtCur(maxEmi, ctx) },
        ],
        steps: [
          `Max allowed EMI = (${fmtCur(monthlyIncome, ctx)} × ${maxDtiPct}%) - ${fmtCur(existingDebt, ctx)} = ${fmtCur(maxEmi, ctx)}`,
          `Maximum loan principal over ${n} months at ${rate}% = ${fmtCur(maxLoan, ctx)}`,
        ],
      };
    }

    case 'loan_tenure': {
      const principal = num(inputs, 'principal', { min: 1, label: 'Loan Amount' });
      const rate = num(inputs, 'rate', { min: 0, max: 60, label: 'Interest Rate (% p.a.)' });
      const emi = num(inputs, 'emi', { min: 1, label: 'Monthly Payment / EMI' });
      const r = rate / 100 / 12;
      if (r > 0 && emi <= principal * r) {
        throw new CalculationError(`Monthly payment must exceed monthly interest (${fmtCur(principal * r, ctx)}) to pay down principal.`);
      }
      const months = r === 0 ? Math.ceil(principal / emi) : Math.ceil(Math.log(emi / (emi - principal * r)) / Math.log(1 + r));
      const years = months / 12;
      return {
        primary: { label: 'Estimated Payoff Tenure', value: months, formatted: `${months} months (${fmtNum(years, ctx)} yrs)` },
        secondary: [
          { label: 'Years', value: years, formatted: `${fmtNum(years, ctx)} years` },
          { label: 'Approx. Total Interest', value: emi * months - principal, formatted: fmtCur(Math.max(0, emi * months - principal), ctx) },
        ],
        steps: [`Logarithmic tenure solve: n = ${months} months (${fmtNum(years, ctx)} years)`],
      };
    }

    case 'loan_outstanding': {
      const principal = num(inputs, 'principal', { min: 1, label: 'Original Loan Amount' });
      const rate = num(inputs, 'rate', { min: 0, max: 60, label: 'Interest Rate (%)' });
      const totalYears = num(inputs, 'years', { min: 1, max: 50, label: 'Original Tenure (Years)' });
      const paidMonths = num(inputs, 'paidMonths', { min: 0, max: totalYears * 12, label: 'Months Already Paid' });
      const r = rate / 100 / 12;
      const n = Math.round(totalYears * 12);
      const emi = computeEmi(principal, rate, n);
      const outstanding =
        r === 0
          ? principal - emi * paidMonths
          : principal * Math.pow(1 + r, paidMonths) - emi * ((Math.pow(1 + r, paidMonths) - 1) / r);
      return {
        primary: { label: 'Remaining Loan Balance', value: Math.max(0, outstanding), formatted: fmtCur(Math.max(0, outstanding), ctx) },
        secondary: [
          { label: 'Monthly EMI', value: emi, formatted: fmtCur(emi, ctx) },
          { label: 'Principal Repaid', value: principal - Math.max(0, outstanding), formatted: fmtCur(principal - Math.max(0, outstanding), ctx) },
          { label: 'Remaining Months', value: n - paidMonths, formatted: `${n - paidMonths} months` },
        ],
        steps: [
          `Monthly EMI = ${fmtCur(emi, ctx)}`,
          `Outstanding balance after ${paidMonths} payments = ${fmtCur(Math.max(0, outstanding), ctx)}`,
        ],
      };
    }

    case 'loan_down_payment': {
      const price = num(inputs, 'price', { min: 1, label: 'Total Asset Price' });
      const downPct = num(inputs, 'downPercent', { min: 0, max: 100, label: 'Down Payment (%)' });
      const closingPct = num(inputs, 'closingPercent', { min: 0, max: 20, defaultVal: 3, label: 'Closing / Fees (%)' });
      const downAmt = (price * downPct) / 100;
      const closingCost = (price * closingPct) / 100;
      const loanNeeded = price - downAmt;
      return {
        primary: { label: 'Down Payment Required', value: downAmt, formatted: fmtCur(downAmt, ctx) },
        secondary: [
          { label: 'Loan Amount Needed', value: loanNeeded, formatted: fmtCur(loanNeeded, ctx) },
          { label: 'Estimated Closing / Registration Costs', value: closingCost, formatted: fmtCur(closingCost, ctx) },
          { label: 'Total Upfront Cash Needed', value: downAmt + closingCost, formatted: fmtCur(downAmt + closingCost, ctx) },
        ],
        steps: [
          `Down Payment = ${fmtCur(price, ctx)} × ${downPct}% = ${fmtCur(downAmt, ctx)}`,
          `Loan Principal = ${fmtCur(loanNeeded, ctx)}, Total Upfront Cash = ${fmtCur(downAmt + closingCost, ctx)}`,
        ],
      };
    }

    case 'loan_compare': {
      const p = num(inputs, 'principal', { min: 1, label: 'Loan Amount' });
      const r1 = num(inputs, 'rateA', { min: 0, max: 60, label: 'Option A Rate (%)' });
      const y1 = num(inputs, 'yearsA', { min: 0.5, max: 50, label: 'Option A Years' });
      const fee1 = num(inputs, 'feeA', { min: 0, defaultVal: 0, label: 'Option A Processing Fee' });
      const r2 = num(inputs, 'rateB', { min: 0, max: 60, label: 'Option B Rate (%)' });
      const y2 = num(inputs, 'yearsB', { min: 0.5, max: 50, label: 'Option B Years' });
      const fee2 = num(inputs, 'feeB', { min: 0, defaultVal: 0, label: 'Option B Processing Fee' });

      const emi1 = computeEmi(p, r1, Math.round(y1 * 12));
      const emi2 = computeEmi(p, r2, Math.round(y2 * 12));
      const tot1 = emi1 * Math.round(y1 * 12) + fee1;
      const tot2 = emi2 * Math.round(y2 * 12) + fee2;
      const diff = Math.abs(tot1 - tot2);
      const better = tot1 <= tot2 ? 'Option A' : 'Option B';

      return {
        primary: { label: `Net Savings (${better} Wins)`, value: diff, formatted: fmtCur(diff, ctx), badge: `${better} is cheaper` },
        secondary: [
          { label: 'Option A Monthly EMI', value: emi1, formatted: fmtCur(emi1, ctx) },
          { label: 'Option B Monthly EMI', value: emi2, formatted: fmtCur(emi2, ctx) },
          { label: 'Option A Total Cost', value: tot1, formatted: fmtCur(tot1, ctx) },
          { label: 'Option B Total Cost', value: tot2, formatted: fmtCur(tot2, ctx) },
        ],
        table: {
          title: 'Side-by-Side Loan Comparison',
          columns: [
            { key: 'metric', label: 'Metric' },
            { key: 'optA', label: 'Option A', align: 'right' },
            { key: 'optB', label: 'Option B', align: 'right' },
          ],
          rows: [
            { metric: 'Interest Rate', optA: `${r1}%`, optB: `${r2}%` },
            { metric: 'Monthly EMI', optA: fmtCur(emi1, ctx), optB: fmtCur(emi2, ctx) },
            { metric: 'Total Interest', optA: fmtCur(tot1 - p - fee1, ctx), optB: fmtCur(tot2 - p - fee2, ctx) },
            { metric: 'Total Cost (incl. fees)', optA: fmtCur(tot1, ctx), optB: fmtCur(tot2, ctx) },
          ],
        },
        steps: [
          `Option A total cost = ${fmtCur(tot1, ctx)}; Option B total cost = ${fmtCur(tot2, ctx)}`,
          `${better} saves ${fmtCur(diff, ctx)} overall.`,
        ],
      };
    }

    case 'loan_ltv': {
      const loan = num(inputs, 'loanAmount', { min: 0, label: 'Loan Amount' });
      const value = num(inputs, 'propertyValue', { min: 1, label: 'Appraised Property Value' });
      const ltv = (loan / value) * 100;
      const equity = Math.max(0, value - loan);
      return {
        primary: { label: 'Loan-to-Value (LTV)', value: ltv, formatted: `${fmtNum(ltv, ctx)}%` },
        secondary: [
          { label: 'Down Payment / Equity', value: equity, formatted: fmtCur(equity, ctx) },
          { label: 'PMI Risk Threshold (US)', value: '80%', formatted: ltv > 80 ? 'Above 80% (PMI likely)' : '80% or below' },
        ],
        steps: [`LTV = (${fmtCur(loan, ctx)} ÷ ${fmtCur(value, ctx)}) × 100 = ${fmtNum(ltv, ctx)}%`],
      };
    }

    case 'loan_balloon': {
      const principal = num(inputs, 'principal', { min: 1, label: 'Loan Amount' });
      const rate = num(inputs, 'rate', { min: 0, max: 60, label: 'Annual Rate (%)' });
      const amortYears = num(inputs, 'amortYears', { min: 1, max: 50, label: 'Amortization Period (Years)' });
      const balloonYears = num(inputs, 'balloonYears', { min: 1, max: amortYears, label: 'Balloon Due After (Years)' });
      const r = rate / 100 / 12;
      const nAmort = Math.round(amortYears * 12);
      const nBal = Math.round(balloonYears * 12);
      const emi = computeEmi(principal, rate, nAmort);
      const balloon = r === 0
        ? principal - emi * nBal
        : principal * Math.pow(1 + r, nBal) - emi * ((Math.pow(1 + r, nBal) - 1) / r);
      return {
        primary: { label: 'Balloon Payment Due', value: Math.max(0, balloon), formatted: fmtCur(Math.max(0, balloon), ctx) },
        secondary: [
          { label: 'Monthly Payment During Term', value: emi, formatted: fmtCur(emi, ctx) },
          { label: 'Total Paid Before Balloon', value: emi * nBal, formatted: fmtCur(emi * nBal, ctx) },
        ],
        steps: [
          `Monthly payment amortized over ${amortYears} years = ${fmtCur(emi, ctx)}`,
          `Remaining balance due at year ${balloonYears} = ${fmtCur(Math.max(0, balloon), ctx)}`,
        ],
      };
    }

    case 'loan_apr': {
      const principal = num(inputs, 'principal', { min: 1, label: 'Loan Amount' });
      const rate = num(inputs, 'rate', { min: 0, max: 60, label: 'Stated Interest Rate (%)' });
      const years = num(inputs, 'years', { min: 0.5, max: 50, label: 'Loan Term (Years)' });
      const fees = num(inputs, 'fees', { min: 0, defaultVal: 0, label: 'Upfront Origination / Loan Fees' });
      const n = Math.round(years * 12);
      const emi = computeEmi(principal, rate, n);
      const netFunded = Math.max(1, principal - fees);

      // Newton-Raphson / binary search for monthly IRR where PV(emi, r, n) = netFunded
      let lo = 0;
      let hi = 0.2;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        const pv = mid === 0 ? emi * n : emi * ((1 - Math.pow(1 + mid, -n)) / mid);
        if (pv > netFunded) lo = mid;
        else hi = mid;
      }
      const apr = ((lo + hi) / 2) * 12 * 100;
      return {
        primary: { label: 'Effective Loan APR', value: apr, formatted: `${fmtNum(apr, ctx)}%` },
        secondary: [
          { label: 'Stated Interest Rate', value: rate, formatted: `${fmtNum(rate, ctx)}%` },
          { label: 'Monthly Payment', value: emi, formatted: fmtCur(emi, ctx) },
          { label: 'Net Amount Disbursed', value: netFunded, formatted: fmtCur(netFunded, ctx) },
        ],
        steps: [
          `EMI on ${fmtCur(principal, ctx)} = ${fmtCur(emi, ctx)}/month`,
          `Solving IRR against net funded ${fmtCur(netFunded, ctx)} gives APR = ${fmtNum(apr, ctx)}%`,
        ],
      };
    }

    case 'loan_rent_vs_buy': {
      const homePrice = num(inputs, 'homePrice', { min: 1, label: 'Home Price' });
      const downPct = num(inputs, 'downPercent', { min: 0, max: 95, defaultVal: 20, label: 'Down Payment (%)' });
      const mortgageRate = num(inputs, 'rate', { min: 0, max: 30, defaultVal: 6.5, label: 'Mortgage Rate (%)' });
      const years = num(inputs, 'years', { min: 1, max: 40, defaultVal: 10, label: 'Holding Period (Years)' });
      const monthlyRent = num(inputs, 'monthlyRent', { min: 1, label: 'Current Monthly Rent' });
      const rentGrowth = num(inputs, 'rentGrowth', { min: 0, max: 20, defaultVal: 3, label: 'Annual Rent Increase (%)' }) / 100;
      const homeAppreciation = num(inputs, 'appreciation', { min: -10, max: 20, defaultVal: 3.5, label: 'Home Appreciation (%)' }) / 100;

      const down = (homePrice * downPct) / 100;
      const loan = homePrice - down;
      const emi = computeEmi(loan, mortgageRate, 360);
      const rM = mortgageRate / 100 / 12;
      const months = Math.round(years * 12);
      const remBalance = rM === 0 ? Math.max(0, loan - emi * months) : Math.max(0, loan * Math.pow(1 + rM, months) - emi * ((Math.pow(1 + rM, months) - 1) / rM));
      const futureHomeVal = homePrice * Math.pow(1 + homeAppreciation, years);
      const buyNetCost = down + emi * months + homePrice * 0.01 * years - (futureHomeVal - remBalance);

      let totalRent = 0;
      for (let y = 0; y < years; y++) {
        totalRent += monthlyRent * 12 * Math.pow(1 + rentGrowth, y);
      }
      const advantage = totalRent - buyNetCost;
      return {
        primary: {
          label: advantage >= 0 ? 'Net Buying Advantage' : 'Net Renting Advantage',
          value: Math.abs(advantage),
          formatted: fmtCur(Math.abs(advantage), ctx),
          badge: advantage >= 0 ? 'Buying is cheaper net' : 'Renting is cheaper net',
        },
        secondary: [
          { label: 'Monthly Mortgage EMI (30yr)', value: emi, formatted: fmtCur(emi, ctx) },
          { label: `Total Rent Over ${years} Yrs`, value: totalRent, formatted: fmtCur(totalRent, ctx) },
          { label: 'Projected Home Equity at Exit', value: futureHomeVal - remBalance, formatted: fmtCur(futureHomeVal - remBalance, ctx) },
        ],
        steps: [
          `Total Rent paid over ${years} yrs = ${fmtCur(totalRent, ctx)}`,
          `Net Buying Cost (payments + 1%/yr maintenance - equity gained) = ${fmtCur(buyNetCost, ctx)}`,
        ],
      };
    }

    default:
      throw new CalculationError(`Unknown loan engine: ${engineId}`);
  }
}
