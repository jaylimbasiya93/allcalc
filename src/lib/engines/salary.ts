import { differenceInCalendarDays, addDays, eachDayOfInterval, format, isValid, isWeekend, parseISO } from 'date-fns';
import { COUNTRIES, computeProgressiveTax } from '@/lib/config/countries';
import type { CalculationContext, CalculationOutput, CountryCode } from '@/lib/types/calculator';
import { CalculationError, fmtCur, fmtNum, num, str } from './helpers';

export function runSalaryEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'sal_convert': {
      const amount = num(inputs, 'amount', { min: 0, label: 'Compensation Amount' });
      const fromPeriod = str(inputs, 'fromPeriod', String(params.fromPeriod || 'hourly'));
      const hoursPerWeek = num(inputs, 'hoursPerWeek', { min: 1, max: 112, defaultVal: 40, label: 'Hours per Week' });
      const weeksPerYear = num(inputs, 'weeksPerYear', { min: 1, max: 52.14, defaultVal: 52, label: 'Weeks per Year' });
      const daysPerWeek = num(inputs, 'daysPerWeek', { min: 1, max: 7, defaultVal: 5, label: 'Working Days per Week' });

      let annual = amount;
      if (fromPeriod === 'hourly') annual = amount * hoursPerWeek * weeksPerYear;
      else if (fromPeriod === 'daily') annual = amount * daysPerWeek * weeksPerYear;
      else if (fromPeriod === 'weekly') annual = amount * weeksPerYear;
      else if (fromPeriod === 'biweekly') annual = amount * (weeksPerYear / 2);
      else if (fromPeriod === 'monthly') annual = amount * 12;

      const monthly = annual / 12;
      const weekly = annual / weeksPerYear;
      const daily = annual / (daysPerWeek * weeksPerYear);
      const hourly = annual / (hoursPerWeek * weeksPerYear);

      const target = String(params.target || 'annual');
      const primaryMap: Record<string, { label: string; value: number }> = {
        annual: { label: 'Annual Salary', value: annual },
        monthly: { label: 'Monthly Salary', value: monthly },
        weekly: { label: 'Weekly Salary', value: weekly },
        daily: { label: 'Daily Wage', value: daily },
        hourly: { label: 'Hourly Rate', value: hourly },
      };
      const chosen = primaryMap[target] ?? primaryMap.annual;
      return {
        primary: { label: chosen.label, value: chosen.value, formatted: fmtCur(chosen.value, ctx) },
        secondary: [
          { label: 'Annual Equivalent', value: annual, formatted: fmtCur(annual, ctx) },
          { label: 'Monthly Equivalent', value: monthly, formatted: fmtCur(monthly, ctx) },
          { label: 'Weekly Equivalent', value: weekly, formatted: fmtCur(weekly, ctx) },
          { label: 'Daily Equivalent', value: daily, formatted: fmtCur(daily, ctx) },
          { label: 'Hourly Equivalent', value: hourly, formatted: fmtCur(hourly, ctx) },
        ],
        steps: [
          `Schedule basis: ${hoursPerWeek} hrs/week, ${daysPerWeek} days/week, ${weeksPerYear} weeks/year`,
          `Annual = ${fmtCur(annual, ctx)}, Monthly = ${fmtCur(monthly, ctx)}, Hourly = ${fmtCur(hourly, ctx)}`,
        ],
      };
    }

    case 'sal_take_home': {
      const countryCode = (str(inputs, 'country', String(params.country || ctx.country || 'GLOBAL')) as CountryCode);
      const countryCfg = COUNTRIES[countryCode] ?? COUNTRIES.GLOBAL;
      const annualGross = num(inputs, 'annualGross', { min: 0, label: 'Annual Gross Salary / CTC' });
      const customDeduction = inputs.otherDeductions ? num(inputs, 'otherDeductions', { min: 0, defaultVal: 0, label: 'Annual Pre-Tax / Other Deductions' }) : 0;

      // India CTC handling: Basic ~ 50% of CTC if CTC mode
      const isCtc = Boolean(params.isCtc);
      const basicShare = isCtc ? num(inputs, 'basicPercent', { min: 20, max: 80, defaultVal: 50, label: 'Basic Salary (% of CTC)' }) / 100 : 1;
      const employerPfIncluded = isCtc && countryCode === 'IN' ? annualGross * basicShare * 0.12 : 0;
      const taxableGross = Math.max(0, annualGross - employerPfIncluded - customDeduction);

      const taxInfo = computeProgressiveTax(taxableGross, countryCode);
      const employeePayroll =
        countryCode === 'IN'
          ? annualGross * basicShare * (countryCfg.payrollRatePercent / 100)
          : taxableGross * (countryCfg.payrollRatePercent / 100);

      const netAnnual = Math.max(0, annualGross - employerPfIncluded - taxInfo.totalIncomeTax - employeePayroll - customDeduction);
      const netMonthly = netAnnual / 12;
      const mode = String(params.mode || 'take_home');

      if (mode === 'net_to_gross') {
        // Binary search to find gross that yields desired netAnnual
        const desiredNet = annualGross;
        let lo = desiredNet;
        let hi = desiredNet * 2.5 + 100000;
        for (let i = 0; i < 50; i++) {
          const mid = (lo + hi) / 2;
          const t = computeProgressiveTax(mid, countryCode);
          const p = mid * (countryCfg.payrollRatePercent / 100);
          const net = mid - t.totalIncomeTax - p;
          if (net < desiredNet) lo = mid;
          else hi = mid;
        }
        const estGross = (lo + hi) / 2;
        return {
          primary: { label: 'Required Annual Gross Salary', value: estGross, formatted: fmtCur(estGross, ctx) },
          secondary: [
            { label: 'Target Net Annual Pay', value: desiredNet, formatted: fmtCur(desiredNet, ctx) },
            { label: 'Required Monthly Gross', value: estGross / 12, formatted: fmtCur(estGross / 12, ctx) },
            { label: 'Country Baseline', value: countryCfg.name, formatted: countryCfg.name },
          ],
          steps: [`Solved iteratively using ${countryCfg.name} (${countryCfg.fiscalYearLabel}) baseline tax brackets.`],
        };
      }

      if (mode === 'payroll_tax') {
        const totalTaxes = taxInfo.totalIncomeTax + employeePayroll;
        return {
          primary: { label: 'Estimated Annual Tax + Payroll', value: totalTaxes, formatted: fmtCur(totalTaxes, ctx) },
          secondary: [
            { label: 'Income Tax', value: taxInfo.totalIncomeTax, formatted: fmtCur(taxInfo.totalIncomeTax, ctx) },
            { label: countryCfg.payrollLabel, value: employeePayroll, formatted: fmtCur(employeePayroll, ctx) },
            { label: 'Effective Tax Rate', value: taxInfo.effectiveRate, formatted: `${fmtNum(taxInfo.effectiveRate, ctx)}%` },
          ],
          steps: [countryCfg.notes],
        };
      }

      return {
        primary: { label: 'Estimated Monthly In-Hand Salary', value: netMonthly, formatted: fmtCur(netMonthly, ctx) },
        secondary: [
          { label: 'Estimated Annual Take-Home', value: netAnnual, formatted: fmtCur(netAnnual, ctx) },
          { label: 'Income Tax (Annual)', value: taxInfo.totalIncomeTax, formatted: fmtCur(taxInfo.totalIncomeTax, ctx) },
          { label: countryCfg.payrollLabel, value: employeePayroll, formatted: fmtCur(employeePayroll, ctx) },
          ...(employerPfIncluded > 0 ? [{ label: 'Employer EPF (Part of CTC)', value: employerPfIncluded, formatted: fmtCur(employerPfIncluded, ctx) }] : []),
          { label: 'Effective Deduction %', value: annualGross > 0 ? ((annualGross - netAnnual) / annualGross) * 100 : 0, formatted: `${fmtNum(annualGross > 0 ? ((annualGross - netAnnual) / annualGross) * 100 : 0, ctx)}%` },
        ],
        chart: {
          type: 'pie',
          title: 'Annual Compensation Breakdown',
          xKey: 'name',
          data: [
            { name: 'Net Take-Home', value: Math.round(netAnnual) },
            { name: 'Income Tax', value: Math.round(taxInfo.totalIncomeTax) },
            { name: 'Payroll / PF', value: Math.round(employeePayroll + employerPfIncluded) },
          ],
          series: [{ key: 'value', label: 'Amount', color: '#2563eb' }],
        },
        steps: [
          `Region Baseline: ${countryCfg.name} (${countryCfg.fiscalYearLabel})`,
          `Taxable Base = ${fmtCur(taxInfo.taxableIncome, ctx)}, Income Tax = ${fmtCur(taxInfo.totalIncomeTax, ctx)}`,
          `Monthly Net In-Hand = ${fmtCur(netMonthly, ctx)}`,
        ],
        warnings: [countryCfg.notes],
      };
    }

    case 'sal_overtime_bonus': {
      const mode = String(params.mode || 'overtime');
      if (mode === 'overtime') {
        const hourlyRate = num(inputs, 'hourlyRate', { min: 0, label: 'Base Hourly Rate' });
        const regularHours = num(inputs, 'regularHours', { min: 0, defaultVal: 40, label: 'Regular Hours' });
        const overtimeHours = num(inputs, 'overtimeHours', { min: 0, label: 'Overtime Hours' });
        const multiplier = num(inputs, 'multiplier', { min: 1, max: 5, defaultVal: 1.5, label: 'Overtime Multiplier (e.g. 1.5×)' });
        const regPay = hourlyRate * regularHours;
        const otPay = hourlyRate * multiplier * overtimeHours;
        const total = regPay + otPay;
        return {
          primary: { label: 'Total Pay (Incl. Overtime)', value: total, formatted: fmtCur(total, ctx) },
          secondary: [
            { label: 'Overtime Pay Only', value: otPay, formatted: fmtCur(otPay, ctx) },
            { label: 'Regular Pay', value: regPay, formatted: fmtCur(regPay, ctx) },
            { label: 'Overtime Hourly Rate', value: hourlyRate * multiplier, formatted: fmtCur(hourlyRate * multiplier, ctx) },
          ],
          steps: [
            `Overtime Pay = ${fmtCur(hourlyRate, ctx)} × ${multiplier} × ${overtimeHours} hrs = ${fmtCur(otPay, ctx)}`,
            `Total = ${fmtCur(regPay, ctx)} + ${fmtCur(otPay, ctx)} = ${fmtCur(total, ctx)}`,
          ],
        };
      }
      if (mode === 'increment') {
        const current = num(inputs, 'currentSalary', { min: 0.01, label: 'Current Salary' });
        const hikePct = num(inputs, 'hikePercent', { min: -99, max: 1000, label: 'Salary Hike (%)' });
        const increase = (current * hikePct) / 100;
        const newSalary = current + increase;
        return {
          primary: { label: 'New Revised Salary', value: newSalary, formatted: fmtCur(newSalary, ctx) },
          secondary: [
            { label: 'Salary Increase Amount', value: increase, formatted: fmtCur(increase, ctx) },
            { label: 'Monthly Difference', value: increase / 12, formatted: fmtCur(increase / 12, ctx) },
          ],
          steps: [`New Salary = ${fmtCur(current, ctx)} × (1 + ${hikePct}%) = ${fmtCur(newSalary, ctx)}`],
        };
      }
      // Bonus
      const salary = num(inputs, 'baseSalary', { min: 0, label: 'Annual Base Salary' });
      const bonusPct = num(inputs, 'bonusPercent', { min: 0, max: 500, label: 'Bonus (%)' });
      const taxPct = num(inputs, 'taxRate', { min: 0, max: 60, defaultVal: 20, label: 'Estimated Tax Withholding (%)' });
      const grossBonus = (salary * bonusPct) / 100;
      const netBonus = grossBonus * (1 - taxPct / 100);
      return {
        primary: { label: 'Net Bonus After Tax', value: netBonus, formatted: fmtCur(netBonus, ctx) },
        secondary: [
          { label: 'Gross Bonus', value: grossBonus, formatted: fmtCur(grossBonus, ctx) },
          { label: 'Estimated Tax Withheld', value: grossBonus - netBonus, formatted: fmtCur(grossBonus - netBonus, ctx) },
        ],
        steps: [`Gross Bonus = ${fmtCur(grossBonus, ctx)}, After ${taxPct}% withholding = ${fmtCur(netBonus, ctx)}`],
      };
    }

    case 'sal_india_benefits': {
      const mode = String(params.mode || 'epf');
      if (mode === 'gratuity') {
        // Payment of Gratuity Act (India): (15 * Last Drawn Salary (Basic + DA) * Completed Years) / 26
        const basicDa = num(inputs, 'basicSalary', { min: 0, label: 'Monthly Basic + DA' });
        const years = num(inputs, 'yearsOfService', { min: 0, max: 60, label: 'Completed Years of Service' });
        const eligible = years >= 5;
        const gratuity = (15 * basicDa * years) / 26;
        return {
          primary: { label: 'Estimated Gratuity', value: gratuity, formatted: fmtCur(gratuity, ctx), badge: eligible ? 'Eligible (5+ yrs)' : 'Standard rule requires 5+ yrs' },
          secondary: [
            { label: 'Statutory Formula', value: '(15 × Basic+DA × Years) ÷ 26', formatted: '(15 × Basic+DA × Years) ÷ 26' },
            { label: 'Tax-Exempt Ceiling (India)', value: 2000000, formatted: fmtCur(2000000, { ...ctx, currency: 'INR' }) },
          ],
          steps: [`Gratuity = (15 × ${fmtCur(basicDa, ctx)} × ${years}) ÷ 26 = ${fmtCur(gratuity, ctx)}`],
        };
      }
      if (mode === 'hra') {
        const basicDa = num(inputs, 'annualBasic', { min: 0, label: 'Annual Basic + DA' });
        const hraReceived = num(inputs, 'hraReceived', { min: 0, label: 'Annual HRA Received' });
        const rentPaid = num(inputs, 'rentPaid', { min: 0, label: 'Annual Rent Paid' });
        const isMetro = str(inputs, 'cityType', 'metro') === 'metro';
        const cond1 = hraReceived;
        const cond2 = basicDa * (isMetro ? 0.5 : 0.4);
        const cond3 = Math.max(0, rentPaid - basicDa * 0.1);
        const exempt = Math.min(cond1, cond2, cond3);
        const taxableHra = Math.max(0, hraReceived - exempt);
        return {
          primary: { label: 'Exempt HRA (Old Tax Regime Sec 10(13A))', value: exempt, formatted: fmtCur(exempt, ctx) },
          secondary: [
            { label: 'Taxable HRA', value: taxableHra, formatted: fmtCur(taxableHra, ctx) },
            { label: '1. Actual HRA Received', value: cond1, formatted: fmtCur(cond1, ctx) },
            { label: `2. ${isMetro ? '50%' : '40%'} of Basic+DA`, value: cond2, formatted: fmtCur(cond2, ctx) },
            { label: '3. Rent Paid - 10% Basic', value: cond3, formatted: fmtCur(cond3, ctx) },
          ],
          steps: [`HRA Exemption = min(${fmtCur(cond1, ctx)}, ${fmtCur(cond2, ctx)}, ${fmtCur(cond3, ctx)}) = ${fmtCur(exempt, ctx)}`],
        };
      }
      // EPF / Provident Fund
      const basic = num(inputs, 'monthlyBasic', { min: 1, label: 'Monthly Basic + DA' });
      const empPct = num(inputs, 'employeePct', { min: 0, max: 100, defaultVal: 12, label: 'Employee Contribution (%)' }) / 100;
      const employerPct = num(inputs, 'employerPct', { min: 0, max: 100, defaultVal: 12, label: 'Employer Contribution (%)' }) / 100;
      const rate = num(inputs, 'interestRate', { min: 0, max: 20, defaultVal: 8.25, label: 'EPF Interest Rate (% p.a.)' }) / 100;
      const years = num(inputs, 'years', { min: 1, max: 45, defaultVal: 20, label: 'Years of Contribution' });
      const monthlyTotal = basic * (empPct + employerPct);
      let corpus = 0;
      const rM = rate / 12;
      for (let m = 0; m < Math.round(years * 12); m++) {
        corpus = (corpus + monthlyTotal) * (1 + rM);
      }
      return {
        primary: { label: 'Projected EPF / PF Corpus', value: corpus, formatted: fmtCur(corpus, ctx) },
        secondary: [
          { label: 'Monthly Total Contribution', value: monthlyTotal, formatted: fmtCur(monthlyTotal, ctx) },
          { label: 'Total Principal Contributed', value: monthlyTotal * 12 * years, formatted: fmtCur(monthlyTotal * 12 * years, ctx) },
          { label: 'Total Interest Earned', value: corpus - monthlyTotal * 12 * years, formatted: fmtCur(corpus - monthlyTotal * 12 * years, ctx) },
        ],
        steps: [`Monthly deposit = ${fmtCur(monthlyTotal, ctx)} compounded at ${(rate * 100).toFixed(2)}% over ${years} years = ${fmtCur(corpus, ctx)}`],
      };
    }

    case 'sal_hr_dates': {
      const mode = String(params.mode || 'notice_period');
      if (mode === 'notice_period') {
        const resignStr = str(inputs, 'resignationDate');
        const noticeDays = num(inputs, 'noticeDays', { min: 1, max: 365, defaultVal: 60, label: 'Notice Period (Days)' });
        const d = parseISO(resignStr);
        if (!isValid(d)) throw new CalculationError('Enter a valid resignation date.');
        const lastDay = addDays(d, Math.round(noticeDays) - 1);
        return {
          primary: { label: 'Last Working Day (Calendar Basis)', value: format(lastDay, 'yyyy-MM-dd'), formatted: format(lastDay, 'MMMM d, yyyy') },
          secondary: [
            { label: 'Day of Week', value: format(lastDay, 'EEEE'), formatted: format(lastDay, 'EEEE') },
            { label: 'Notice Duration', value: noticeDays, formatted: `${noticeDays} calendar days` },
          ],
          steps: [`Resignation ${format(d, 'PPP')} + ${noticeDays - 1} days = ${format(lastDay, 'PPP')}`],
        };
      }
      if (mode === 'working_days') {
        const startStr = str(inputs, 'startDate');
        const endStr = str(inputs, 'endDate');
        const s = parseISO(startStr);
        const e = parseISO(endStr);
        if (!isValid(s) || !isValid(e)) throw new CalculationError('Enter valid start and end dates.');
        if (e < s) throw new CalculationError('End date must be on or after start date.');
        const holidays = num(inputs, 'holidays', { min: 0, max: 365, defaultVal: 0, label: 'Public Holidays' });
        const allDays = eachDayOfInterval({ start: s, end: e });
        const weekdays = allDays.filter((day) => !isWeekend(day)).length;
        const working = Math.max(0, weekdays - holidays);
        return {
          primary: { label: 'Net Working Days', value: working, formatted: `${working} working days` },
          secondary: [
            { label: 'Total Calendar Days', value: allDays.length, formatted: `${allDays.length} days` },
            { label: 'Weekend Days', value: allDays.length - weekdays, formatted: `${allDays.length - weekdays} days` },
          ],
          steps: [`Weekdays (${weekdays}) - Public Holidays (${holidays}) = ${working} working days`],
        };
      }
      // Work experience
      const startStr = str(inputs, 'startDate');
      const endStr = str(inputs, 'endDate') || format(new Date(), 'yyyy-MM-dd');
      const s = parseISO(startStr);
      const e = parseISO(endStr);
      if (!isValid(s) || !isValid(e) || e < s) throw new CalculationError('Provide valid start and end dates.');
      const days = differenceInCalendarDays(e, s);
      const yrs = Math.floor(days / 365.25);
      const mos = Math.floor((days - yrs * 365.25) / 30.4375);
      const remD = Math.max(0, Math.round(days - yrs * 365.25 - mos * 30.4375));
      return {
        primary: { label: 'Total Work Experience', value: days / 365.25, formatted: `${yrs} yrs ${mos} mos ${remD} days` },
        secondary: [
          { label: 'Total Years (Decimal)', value: days / 365.25, formatted: `${fmtNum(days / 365.25, ctx)} yrs` },
          { label: 'Total Months', value: Math.floor(days / 30.4375), formatted: `${Math.floor(days / 30.4375)} months` },
          { label: 'Total Days', value: days, formatted: `${days} days` },
        ],
        steps: [`${format(s, 'PPP')} to ${format(e, 'PPP')} = ${days} calendar days (≈ ${yrs} years, ${mos} months)`],
      };
    }

    case 'sal_hr_metrics': {
      const mode = String(params.mode || 'leave_balance');
      if (mode === 'leave_balance') {
        const accrued = num(inputs, 'accruedDays', { min: 0, label: 'Annual / Accrued Leave Days' });
        const carried = num(inputs, 'carriedOver', { min: 0, defaultVal: 0, label: 'Carried Over Days' });
        const used = num(inputs, 'usedDays', { min: 0, defaultVal: 0, label: 'Leave Days Used' });
        const balance = accrued + carried - used;
        return {
          primary: { label: 'Remaining Leave Balance', value: balance, formatted: `${fmtNum(balance, ctx)} days` },
          secondary: [{ label: 'Total Entitlement', value: accrued + carried, formatted: `${fmtNum(accrued + carried, ctx)} days` }],
          steps: [`${accrued} + ${carried} - ${used} = ${fmtNum(balance, ctx)} days`],
        };
      }
      if (mode === 'severance') {
        const weeklyPay = num(inputs, 'weeklyPay', { min: 0, label: 'Weekly Base Pay' });
        const years = num(inputs, 'yearsOfService', { min: 0, max: 60, label: 'Years of Service' });
        const weeksPerYear = num(inputs, 'weeksPerYear', { min: 0.5, max: 12, defaultVal: 2, label: 'Weeks of Pay per Year' });
        const gross = weeklyPay * years * weeksPerYear;
        return {
          primary: { label: 'Estimated Severance Pay', value: gross, formatted: fmtCur(gross, ctx) },
          secondary: [{ label: 'Total Weeks Covered', value: years * weeksPerYear, formatted: `${fmtNum(years * weeksPerYear, ctx)} weeks` }],
          steps: [`${fmtCur(weeklyPay, ctx)}/wk × ${years} yrs × ${weeksPerYear} wks/yr = ${fmtCur(gross, ctx)}`],
        };
      }
      if (mode === 'retention_turnover') {
        const startCount = num(inputs, 'startEmployees', { min: 1, label: 'Starting Headcount' });
        const endCount = num(inputs, 'endEmployees', { min: 0, label: 'Ending Headcount' });
        const leftCount = num(inputs, 'employeesLeft', { min: 0, label: 'Employees Who Left' });
        const avgHeadcount = (startCount + endCount) / 2;
        if (avgHeadcount <= 0) throw new CalculationError('Average headcount must be > 0.');
        const turnover = (leftCount / avgHeadcount) * 100;
        const retention = Math.max(0, 100 - turnover);
        const isRetention = String(params.subMode || 'retention') === 'retention';
        return {
          primary: {
            label: isRetention ? 'Employee Retention Rate' : 'Employee Turnover Rate',
            value: isRetention ? retention : turnover,
            formatted: `${fmtNum(isRetention ? retention : turnover, ctx)}%`,
          },
          secondary: [
            { label: 'Turnover Rate', value: turnover, formatted: `${fmtNum(turnover, ctx)}%` },
            { label: 'Retention Rate', value: retention, formatted: `${fmtNum(retention, ctx)}%` },
            { label: 'Average Headcount', value: avgHeadcount, formatted: fmtNum(avgHeadcount, ctx) },
          ],
          steps: [`Turnover = (${leftCount} ÷ ${fmtNum(avgHeadcount, ctx)}) × 100 = ${fmtNum(turnover, ctx)}%`],
        };
      }
      if (mode === 'freelancer_rate') {
        const targetIncome = num(inputs, 'targetAnnualNet', { min: 1, label: 'Target Annual Take-Home' });
        const annualExpenses = num(inputs, 'annualExpenses', { min: 0, defaultVal: 5000, label: 'Annual Business Expenses' });
        const taxPct = num(inputs, 'taxRate', { min: 0, max: 60, defaultVal: 25, label: 'Effective Tax Rate (%)' }) / 100;
        const billableHoursWeek = num(inputs, 'billableHours', { min: 1, max: 80, defaultVal: 25, label: 'Billable Hours / Week' });
        const workingWeeks = num(inputs, 'workingWeeks', { min: 1, max: 52, defaultVal: 46, label: 'Working Weeks / Year' });
        const grossNeeded = targetIncome / (1 - taxPct) + annualExpenses;
        const totalBillableHours = billableHoursWeek * workingWeeks;
        const hourlyRate = grossNeeded / totalBillableHours;
        return {
          primary: { label: 'Minimum Billable Hourly Rate', value: hourlyRate, formatted: `${fmtCur(hourlyRate, ctx)}/hr` },
          secondary: [
            { label: 'Day Rate (8 hrs)', value: hourlyRate * 8, formatted: fmtCur(hourlyRate * 8, ctx) },
            { label: 'Gross Annual Revenue Target', value: grossNeeded, formatted: fmtCur(grossNeeded, ctx) },
          ],
          steps: [
            `Gross Revenue Needed = ${fmtCur(grossNeeded, ctx)}`,
            `Billable Hours/Yr = ${billableHoursWeek} × ${workingWeeks} = ${totalBillableHours} hrs`,
            `Hourly Rate = ${fmtCur(hourlyRate, ctx)}/hr`,
          ],
        };
      }
      // Cost of hiring / Unemployment / Pension / Retirement Age
      if (mode === 'retirement_age') {
        const birthYear = num(inputs, 'birthYear', { min: 1930, max: 2020, label: 'Birth Year' });
        const retireAge = num(inputs, 'targetAge', { min: 45, max: 80, defaultVal: 65, label: 'Target Retirement Age' });
        const retireYear = Math.round(birthYear + retireAge);
        const currentYear = new Date().getFullYear();
        return {
          primary: { label: 'Target Retirement Year', value: retireYear, formatted: String(retireYear) },
          secondary: [
            { label: 'Years Remaining (approx.)', value: Math.max(0, retireYear - currentYear), formatted: `${Math.max(0, retireYear - currentYear)} years` },
          ],
          steps: [`${birthYear} + ${retireAge} = ${retireYear}`],
        };
      }
      if (mode === 'pension') {
        const finalSalary = num(inputs, 'finalSalary', { min: 0, label: 'Final Average Annual Salary' });
        const years = num(inputs, 'yearsOfService', { min: 1, max: 50, label: 'Years of Service' });
        const accrual = num(inputs, 'accrualRate', { min: 0.1, max: 5, defaultVal: 1.5, label: 'Accrual Rate per Year (%)' }) / 100;
        const annualPension = finalSalary * years * accrual;
        return {
          primary: { label: 'Annual Pension Benefit', value: annualPension, formatted: fmtCur(annualPension, ctx) },
          secondary: [
            { label: 'Monthly Pension', value: annualPension / 12, formatted: fmtCur(annualPension / 12, ctx) },
            { label: 'Income Replacement %', value: years * accrual * 100, formatted: `${fmtNum(years * accrual * 100, ctx)}%` },
          ],
          steps: [`Annual Pension = ${fmtCur(finalSalary, ctx)} × ${years} × ${(accrual * 100).toFixed(2)}% = ${fmtCur(annualPension, ctx)}`],
        };
      }
      if (mode === 'unemployment') {
        const weeklyWage = num(inputs, 'weeklyWage', { min: 0, label: 'Average Weekly Gross Wage' });
        const replacementPct = num(inputs, 'replacementRate', { min: 10, max: 100, defaultVal: 50, label: 'Replacement Rate (%)' }) / 100;
        const cap = num(inputs, 'maxCap', { min: 50, defaultVal: 600, label: 'Weekly Benefit Cap' });
        const weeks = num(inputs, 'weeks', { min: 1, max: 52, defaultVal: 26, label: 'Benefit Weeks' });
        const weeklyBenefit = Math.min(cap, weeklyWage * replacementPct);
        return {
          primary: { label: 'Estimated Weekly Benefit', value: weeklyBenefit, formatted: fmtCur(weeklyBenefit, ctx) },
          secondary: [{ label: `Total Potential (${weeks} wks)`, value: weeklyBenefit * weeks, formatted: fmtCur(weeklyBenefit * weeks, ctx) }],
          steps: [`min(${fmtCur(cap, ctx)}, ${fmtCur(weeklyWage, ctx)} × ${(replacementPct * 100).toFixed(0)}%) = ${fmtCur(weeklyBenefit, ctx)}/week`],
        };
      }
      // Cost of hiring
      const salary = num(inputs, 'annualSalary', { min: 0, label: 'Base Annual Salary' });
      const recruiterFeePct = num(inputs, 'recruiterFeePct', { min: 0, max: 50, defaultVal: 15, label: 'Recruiting Fee (%)' }) / 100;
      const onboardingCost = num(inputs, 'onboardingCost', { min: 0, defaultVal: 3000, label: 'Advertising, Background & Onboarding' });
      const benefitsPct = num(inputs, 'benefitsPct', { min: 0, max: 60, defaultVal: 20, label: 'Benefits & Employer Taxes (%)' }) / 100;
      const hireCost = salary * recruiterFeePct + onboardingCost;
      const totalYear1 = salary * (1 + benefitsPct) + hireCost;
      return {
        primary: { label: 'Direct Hiring Cost', value: hireCost, formatted: fmtCur(hireCost, ctx) },
        secondary: [
          { label: 'Total Year-1 Loaded Cost', value: totalYear1, formatted: fmtCur(totalYear1, ctx) },
          { label: 'Cost Multiplier vs Base', value: salary > 0 ? totalYear1 / salary : 0, formatted: salary > 0 ? `${fmtNum(totalYear1 / salary, ctx)}×` : '—' },
        ],
        steps: [`Hiring Cost = ${fmtCur(salary * recruiterFeePct, ctx)} fee + ${fmtCur(onboardingCost, ctx)} onboarding = ${fmtCur(hireCost, ctx)}`],
      };
    }

    default:
      throw new CalculationError(`Unknown salary engine: ${engineId}`);
  }
}
