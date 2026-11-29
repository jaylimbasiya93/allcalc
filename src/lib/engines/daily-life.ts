import {
  addDays,
  addMonths,
  addYears,
  differenceInCalendarDays,
  differenceInMonths,
  differenceInYears,
  eachDayOfInterval,
  format,
  getISOWeek,
  isLeapYear,
  isValid,
  isWeekend,
  parseISO,
} from 'date-fns';
import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { CalculationError, fmtCur, fmtNum, num, parseNumberList, rows, str } from './helpers';

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function runDailyLifeEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'life_age': {
      const dobStr = str(inputs, 'birthDate');
      const refStr = str(inputs, 'targetDate') || format(new Date(), 'yyyy-MM-dd');
      const dob = parseISO(dobStr);
      const ref = parseISO(refStr);
      if (!isValid(dob) || !isValid(ref)) throw new CalculationError('Enter valid dates (YYYY-MM-DD).');
      if (ref < dob) throw new CalculationError('Target date must be on or after birth date.');
      const years = differenceInYears(ref, dob);
      const afterYears = addYears(dob, years);
      const months = differenceInMonths(ref, afterYears);
      const afterMonths = addMonths(afterYears, months);
      const days = differenceInCalendarDays(ref, afterMonths);
      const totalDays = differenceInCalendarDays(ref, dob);
      return {
        primary: { label: 'Exact Age', value: years, formatted: `${years} years, ${months} months, ${days} days` },
        secondary: [
          { label: 'Total Months', value: years * 12 + months, formatted: `${years * 12 + months} months` },
          { label: 'Total Weeks', value: Math.floor(totalDays / 7), formatted: `${Math.floor(totalDays / 7)} weeks` },
          { label: 'Total Days', value: totalDays, formatted: `${totalDays.toLocaleString()} days` },
        ],
        steps: [`From ${format(dob, 'PPP')} to ${format(ref, 'PPP')} = ${years}y ${months}m ${days}d (${totalDays} total days)`],
      };
    }

    case 'life_date_diff': {
      const s = parseISO(str(inputs, 'startDate'));
      const e = parseISO(str(inputs, 'endDate') || format(new Date(), 'yyyy-MM-dd'));
      if (!isValid(s) || !isValid(e)) throw new CalculationError('Enter valid dates.');
      const days = differenceInCalendarDays(e, s);
      const absDays = Math.abs(days);
      const mode = String(params.mode || 'days');
      if (mode === 'business_days') {
        const [fromD, toD] = s <= e ? [s, e] : [e, s];
        const all = eachDayOfInterval({ start: fromD, end: toD });
        const biz = all.filter((d) => !isWeekend(d)).length;
        return {
          primary: { label: 'Business Days (Mon–Fri)', value: biz, formatted: `${biz} business days` },
          secondary: [{ label: 'Total Calendar Days', value: all.length, formatted: `${all.length} days` }],
          steps: [`Counted Monday–Friday days between ${format(fromD, 'PPP')} and ${format(toD, 'PPP')} = ${biz}`],
        };
      }
      return {
        primary: { label: 'Difference in Days', value: days, formatted: `${days} days` },
        secondary: [
          { label: 'Weeks + Days', value: `${Math.floor(absDays / 7)}w ${absDays % 7}d`, formatted: `${Math.floor(absDays / 7)} weeks, ${absDays % 7} days` },
          { label: 'Approximate Months', value: absDays / 30.4375, formatted: `${fmtNum(absDays / 30.4375, ctx)} months` },
        ],
        steps: [`${format(e, 'PPP')} - ${format(s, 'PPP')} = ${days} calendar days`],
      };
    }

    case 'life_time_calc': {
      const t1 = str(inputs, 'startTime', '09:00');
      const t2 = str(inputs, 'endTime', '17:30');
      const [h1, m1] = t1.split(':').map(Number);
      const [h2, m2] = t2.split(':').map(Number);
      let diffMins = h2 * 60 + m2 - (h1 * 60 + m1);
      if (diffMins < 0) diffMins += 1440;
      const breakMins = inputs.breakMinutes !== undefined ? num(inputs, 'breakMinutes', { min: 0, max: 600, defaultVal: 0, label: 'Break (Minutes)' }) : 0;
      const netMins = Math.max(0, diffMins - breakMins);
      const hrs = Math.floor(netMins / 60);
      const remM = netMins % 60;
      const mode = String(params.mode || 'duration');
      return {
        primary:
          mode === 'minutes'
            ? { label: 'Total Minutes', value: netMins, formatted: `${netMins} minutes` }
            : { label: 'Net Duration', value: netMins / 60, formatted: `${hrs}h ${remM}m (${fmtNum(netMins / 60, ctx)} hrs)` },
        secondary: [
          { label: 'Decimal Hours', value: netMins / 60, formatted: `${fmtNum(netMins / 60, ctx)} hours` },
          { label: 'Total Minutes', value: netMins, formatted: `${netMins} minutes` },
          { label: 'Total Seconds', value: netMins * 60, formatted: `${(netMins * 60).toLocaleString()} seconds` },
        ],
        steps: [`From ${t1} to ${t2} = ${diffMins} mins; minus ${breakMins} min break = ${netMins} mins (${hrs}h ${remM}m)`],
      };
    }

    case 'life_pct_change': {
      const oldV = num(inputs, 'oldValue', { label: 'Initial / Old Value' });
      const newV = num(inputs, 'newValue', { label: 'New Value' });
      if (oldV === 0) throw new CalculationError('Initial value cannot be 0 for percentage change.');
      const diff = newV - oldV;
      const pct = (diff / Math.abs(oldV)) * 100;
      const mode = String(params.mode || 'change');
      const label =
        mode === 'increase'
          ? 'Percentage Increase'
          : mode === 'decrease'
          ? 'Percentage Decrease'
          : 'Percentage Change';
      const displayVal = mode === 'decrease' ? -pct : pct;
      return {
        primary: { label, value: displayVal, formatted: `${displayVal >= 0 && mode === 'change' ? '+' : ''}${fmtNum(displayVal, ctx)}%` },
        secondary: [
          { label: 'Absolute Difference', value: diff, formatted: fmtNum(diff, ctx) },
          { label: 'Ratio (New ÷ Old)', value: newV / oldV, formatted: `${fmtNum(newV / oldV, ctx)}×` },
        ],
        steps: [`((${newV} - ${oldV}) ÷ |${oldV}|) × 100 = ${fmtNum(pct, ctx)}%`],
      };
    }

    case 'life_average': {
      const mode = String(params.mode || 'average');
      if (mode === 'weighted') {
        const items = rows(inputs, 'items');
        if (items.length === 0) throw new CalculationError('Add at least one value and weight.');
        let wSum = 0;
        let totW = 0;
        items.forEach((it, i) => {
          const v = Number(it.value ?? 0);
          const w = Number(it.weight ?? 1);
          if (!Number.isFinite(v) || !Number.isFinite(w) || w < 0) {
            throw new CalculationError(`Row ${i + 1} has invalid value or negative weight.`);
          }
          wSum += v * w;
          totW += w;
        });
        if (totW <= 0) throw new CalculationError('Sum of weights must be > 0.');
        const avg = wSum / totW;
        return {
          primary: { label: 'Weighted Average', value: avg, formatted: fmtNum(avg, ctx) },
          secondary: [{ label: 'Total Weight', value: totW, formatted: fmtNum(totW, ctx) }],
          steps: [`Weighted Avg = ${fmtNum(wSum, ctx)} ÷ ${fmtNum(totW, ctx)} = ${fmtNum(avg, ctx)}`],
        };
      }
      const nums = parseNumberList(str(inputs, 'numbers', '10, 20, 30, 40'));
      const sum = nums.reduce((a, b) => a + b, 0);
      const mean = sum / nums.length;
      return {
        primary: { label: 'Arithmetic Mean (Average)', value: mean, formatted: fmtNum(mean, ctx) },
        secondary: [
          { label: 'Sum', value: sum, formatted: fmtNum(sum, ctx) },
          { label: 'Count', value: nums.length, formatted: String(nums.length) },
          { label: 'Min / Max', value: `${Math.min(...nums)} / ${Math.max(...nums)}`, formatted: `${Math.min(...nums)} / ${Math.max(...nums)}` },
        ],
        steps: [`Sum = ${fmtNum(sum, ctx)} ÷ ${nums.length} numbers = ${fmtNum(mean, ctx)}`],
      };
    }

    case 'life_ratio_fraction': {
      const mode = String(params.mode || 'ratio');
      if (mode === 'ratio' || mode === 'proportion') {
        const a = num(inputs, 'a', { min: 0.0001, label: 'Value A' });
        const b = num(inputs, 'b', { min: 0.0001, label: 'Value B' });
        const c = inputs.c !== undefined && inputs.c !== '' ? num(inputs, 'c', { min: 0.0001, label: 'Target C' }) : null;
        if (c !== null) {
          const x = (b * c) / a;
          return {
            primary: { label: 'Solved Proportion (X)', value: x, formatted: fmtNum(x, ctx) },
            secondary: [{ label: 'Ratio A : B', value: `${a}:${b}`, formatted: `${a} : ${b}` }],
            steps: [`${a} : ${b} = ${c} : X ⇒ X = (${b} × ${c}) ÷ ${a} = ${fmtNum(x, ctx)}`],
          };
        }
        const g = gcd(a, b);
        return {
          primary: { label: 'Simplified Ratio', value: `${a / g}:${b / g}`, formatted: `${fmtNum(a / g, ctx)} : ${fmtNum(b / g, ctx)}` },
          secondary: [{ label: 'Decimal Ratio (A ÷ B)', value: a / b, formatted: fmtNum(a / b, ctx) }],
          steps: [`Dividing both terms by GCD (${g}) gives ${a / g} : ${b / g}`],
        };
      }
      if (mode === 'dec_to_frac') {
        const dec = num(inputs, 'decimal', { label: 'Decimal Number' });
        const tol = 1e-6;
        let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
        let b = Math.abs(dec);
        do {
          const a = Math.floor(b);
          let aux = h1; h1 = a * h1 + h2; h2 = aux;
          aux = k1; k1 = a * k1 + k2; k2 = aux;
          b = 1 / (b - a);
        } while (Math.abs(Math.abs(dec) - h1 / k1) > Math.abs(dec) * tol && k1 < 100000);
        const sign = dec < 0 ? '-' : '';
        return {
          primary: { label: 'Fraction', value: `${sign}${h1}/${k1}`, formatted: `${sign}${h1} / ${k1}` },
          secondary: [{ label: 'Decimal Value', value: dec, formatted: fmtNum(dec, ctx) }],
          steps: [`Continued-fraction approximation: ${dec} = ${sign}${h1}/${k1}`],
        };
      }
      if (mode === 'frac_to_dec') {
        const n = num(inputs, 'numerator', { label: 'Numerator' });
        const d = num(inputs, 'denominator', { label: 'Denominator' });
        if (d === 0) throw new CalculationError('Denominator cannot be 0.');
        const dec = n / d;
        return {
          primary: { label: 'Decimal Value', value: dec, formatted: fmtNum(dec, ctx) },
          secondary: [{ label: 'Percentage', value: dec * 100, formatted: `${fmtNum(dec * 100, ctx)}%` }],
          steps: [`${n} ÷ ${d} = ${fmtNum(dec, ctx)}`],
        };
      }
      // Fraction arithmetic
      const n1 = num(inputs, 'n1', { label: 'Numerator 1' });
      const d1 = num(inputs, 'd1', { label: 'Denominator 1' });
      const op = str(inputs, 'op', '+');
      const n2 = num(inputs, 'n2', { label: 'Numerator 2' });
      const d2 = num(inputs, 'd2', { label: 'Denominator 2' });
      if (d1 === 0 || d2 === 0) throw new CalculationError('Denominators cannot be 0.');
      let rn = 0;
      let rd = 1;
      if (op === '+') { rn = n1 * d2 + n2 * d1; rd = d1 * d2; }
      else if (op === '-') { rn = n1 * d2 - n2 * d1; rd = d1 * d2; }
      else if (op === '*') { rn = n1 * n2; rd = d1 * d2; }
      else {
        if (n2 === 0) throw new CalculationError('Cannot divide by a zero fraction.');
        rn = n1 * d2; rd = d1 * n2;
      }
      const g = gcd(rn, rd);
      const sn = (rd < 0 ? -rn : rn) / g;
      const sd = Math.abs(rd) / g;
      return {
        primary: { label: 'Simplified Fraction', value: `${sn}/${sd}`, formatted: sd === 1 ? String(sn) : `${sn} / ${sd}` },
        secondary: [{ label: 'Decimal Equivalent', value: sn / sd, formatted: fmtNum(sn / sd, ctx) }],
        steps: [`(${n1}/${d1}) ${op} (${n2}/${d2}) = ${rn}/${rd} = ${sn}/${sd}`],
      };
    }

    case 'life_math_utils': {
      const mode = String(params.mode || 'rounding');
      if (mode === 'random') {
        const minV = Math.ceil(num(inputs, 'min', { defaultVal: 1, label: 'Minimum' }));
        const maxV = Math.floor(num(inputs, 'max', { defaultVal: 100, label: 'Maximum' }));
        if (maxV < minV) throw new CalculationError('Maximum must be >= Minimum.');
        const val = Math.floor(Math.random() * (maxV - minV + 1)) + minV;
        return {
          primary: { label: 'Generated Number', value: val, formatted: String(val) },
          secondary: [{ label: 'Range', value: `${minV}–${maxV}`, formatted: `${minV} to ${maxV}` }],
          steps: [`Uniform integer sampled between ${minV} and ${maxV}: ${val}`],
        };
      }
      if (mode === 'sequence') {
        const first = num(inputs, 'firstTerm', { label: 'First Term (a₁)' });
        const step = num(inputs, 'stepOrRatio', { label: 'Common Difference (d) or Ratio (r)' });
        const n = Math.round(num(inputs, 'n', { min: 1, max: 1000, defaultVal: 10, label: 'Term Count (n)' }));
        const kind = str(inputs, 'seqType', 'arithmetic');
        const nth = kind === 'geometric' ? first * Math.pow(step, n - 1) : first + (n - 1) * step;
        const sum =
          kind === 'geometric'
            ? step === 1
              ? first * n
              : (first * (Math.pow(step, n) - 1)) / (step - 1)
            : (n / 2) * (2 * first + (n - 1) * step);
        return {
          primary: { label: `${n}th Term`, value: nth, formatted: fmtNum(nth, ctx) },
          secondary: [{ label: `Sum of First ${n} Terms`, value: sum, formatted: fmtNum(sum, ctx) }],
          steps: [`${kind === 'geometric' ? 'Geometric' : 'Arithmetic'} sequence: aₙ = ${fmtNum(nth, ctx)}, Sₙ = ${fmtNum(sum, ctx)}`],
        };
      }
      // Rounding
      const val = num(inputs, 'value', { label: 'Number to Round' });
      const places = Math.round(num(inputs, 'decimals', { min: 0, max: 10, defaultVal: 2, label: 'Decimal Places' }));
      const rounded = Number(val.toFixed(places));
      return {
        primary: { label: `Rounded (${places} decimals)`, value: rounded, formatted: rounded.toFixed(places) },
        secondary: [
          { label: 'Floor (Down)', value: Math.floor(val), formatted: String(Math.floor(val)) },
          { label: 'Ceiling (Up)', value: Math.ceil(val), formatted: String(Math.ceil(val)) },
        ],
        steps: [`${val} rounded to ${places} decimal place(s) = ${rounded.toFixed(places)}`],
      };
    }

    case 'life_utility_bills': {
      const mode = String(params.mode || 'electricity');
      if (mode === 'electricity' || mode === 'electricity_usage') {
        const watts = inputs.watts !== undefined ? num(inputs, 'watts', { min: 1, label: 'Appliance Power (Watts)' }) : 0;
        const hoursDay = inputs.hoursPerDay !== undefined ? num(inputs, 'hoursPerDay', { min: 0, max: 24, defaultVal: 8, label: 'Hours / Day' }) : 0;
        const days = inputs.days !== undefined ? num(inputs, 'days', { min: 1, max: 365, defaultVal: 30, label: 'Billing Days' }) : 30;
        const kwh = inputs.unitsKwh !== undefined ? num(inputs, 'unitsKwh', { min: 0, label: 'Monthly Consumption (kWh / Units)' }) : (watts * hoursDay * days) / 1000;
        const rate = num(inputs, 'ratePerKwh', { min: 0, defaultVal: 0.15, label: 'Tariff per kWh / Unit' });
        const fixedCharge = inputs.fixedCharge !== undefined ? num(inputs, 'fixedCharge', { min: 0, defaultVal: 0, label: 'Fixed Meter Charge' }) : 0;
        const energyCost = kwh * rate;
        const total = energyCost + fixedCharge;
        return {
          primary:
            mode === 'electricity_usage'
              ? { label: 'Total Energy Usage', value: kwh, formatted: `${fmtNum(kwh, ctx)} kWh` }
              : { label: 'Estimated Electricity Bill', value: total, formatted: fmtCur(total, ctx) },
          secondary: [
            { label: 'Units Consumed', value: kwh, formatted: `${fmtNum(kwh, ctx)} kWh` },
            { label: 'Energy Charge', value: energyCost, formatted: fmtCur(energyCost, ctx) },
            { label: 'Total Estimated Bill', value: total, formatted: fmtCur(total, ctx) },
          ],
          steps: [`Consumption = ${fmtNum(kwh, ctx)} kWh × ${fmtCur(rate, ctx)}/kWh + ${fmtCur(fixedCharge, ctx)} fixed = ${fmtCur(total, ctx)}`],
        };
      }
      // Water or Gas bill
      const usage = num(inputs, 'usage', { min: 0, label: 'Units / Volume Consumed' });
      const rate = num(inputs, 'rate', { min: 0, label: 'Rate per Unit' });
      const fixed = num(inputs, 'fixedCharge', { min: 0, defaultVal: 0, label: 'Fixed Service Fee' });
      const total = usage * rate + fixed;
      return {
        primary: { label: 'Estimated Utility Bill', value: total, formatted: fmtCur(total, ctx) },
        secondary: [{ label: 'Usage Charge', value: usage * rate, formatted: fmtCur(usage * rate, ctx) }],
        steps: [`(${usage} × ${fmtCur(rate, ctx)}) + ${fmtCur(fixed, ctx)} = ${fmtCur(total, ctx)}`],
      };
    }

    case 'life_unit_price': {
      const price = num(inputs, 'price', { min: 0, label: 'Total Price' });
      const qty = num(inputs, 'quantity', { min: 0.0001, label: 'Quantity / Size' });
      const unitCost = price / qty;
      return {
        primary: { label: 'Cost Per Unit', value: unitCost, formatted: fmtCur(unitCost, ctx) },
        secondary: [{ label: 'Total Quantity', value: qty, formatted: fmtNum(qty, ctx) }],
        steps: [`Unit Cost = ${fmtCur(price, ctx)} ÷ ${qty} = ${fmtCur(unitCost, ctx)}`],
      };
    }

    case 'life_date_ops': {
      const mode = String(params.mode || 'add');
      const d = parseISO(str(inputs, 'date'));
      if (!isValid(d)) throw new CalculationError('Enter a valid date (YYYY-MM-DD).');
      if (mode === 'week_number') {
        const wk = getISOWeek(d);
        return {
          primary: { label: 'ISO Week Number', value: wk, formatted: `Week ${wk}` },
          secondary: [
            { label: 'Day of Week', value: format(d, 'EEEE'), formatted: format(d, 'EEEE') },
            { label: 'Leap Year?', value: isLeapYear(d) ? 'Yes' : 'No', formatted: isLeapYear(d) ? 'Yes' : 'No' },
          ],
          steps: [`${format(d, 'PPP')} falls in ISO Week ${wk}.`],
        };
      }
      const days = Math.round(num(inputs, 'days', { min: 0, max: 50000, label: 'Number of Days' }));
      const res = mode === 'subtract' ? addDays(d, -days) : addDays(d, days);
      return {
        primary: { label: 'Resulting Date', value: format(res, 'yyyy-MM-dd'), formatted: format(res, 'MMMM d, yyyy') },
        secondary: [{ label: 'Weekday', value: format(res, 'EEEE'), formatted: format(res, 'EEEE') }],
        steps: [`${format(d, 'PPP')} ${mode === 'subtract' ? '-' : '+'} ${days} days = ${format(res, 'PPP')}`],
      };
    }

    case 'life_world_time': {
      const hour = num(inputs, 'hour', { min: 0, max: 23, defaultVal: 12, label: 'Source Hour (0–23)' });
      const minute = num(inputs, 'minute', { min: 0, max: 59, defaultVal: 0, label: 'Source Minute (0–59)' });
      const fromOffset = num(inputs, 'fromOffset', { min: -12, max: 14, defaultVal: 0, label: 'Source UTC Offset (hrs)' });
      const toOffset = num(inputs, 'toOffset', { min: -12, max: 14, defaultVal: 5.5, label: 'Target UTC Offset (hrs)' });
      const diffMins = Math.round((toOffset - fromOffset) * 60);
      const totalMins = hour * 60 + minute + diffMins;
      const dayShift = Math.floor(totalMins / 1440);
      const norm = ((totalMins % 1440) + 1440) % 1440;
      const outTime = `${String(Math.floor(norm / 60)).padStart(2, '0')}:${String(norm % 60).padStart(2, '0')}`;
      return {
        primary: { label: 'Converted Time', value: outTime, formatted: `${outTime}${dayShift !== 0 ? ` (${dayShift > 0 ? '+1 day' : '-1 day'})` : ''}` },
        secondary: [{ label: 'Time Difference', value: diffMins / 60, formatted: `${diffMins >= 0 ? '+' : ''}${fmtNum(diffMins / 60, ctx)} hours` }],
        steps: [`Offset delta = ${toOffset} - (${fromOffset}) = ${diffMins / 60} hrs ⇒ ${outTime}`],
      };
    }

    default:
      throw new CalculationError(`Unknown daily-life engine: ${engineId}`);
  }
}
