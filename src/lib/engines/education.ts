import { differenceInCalendarDays, addDays, format, isValid, parseISO } from 'date-fns';
import { UNIVERSITY_SCHEMES } from '@/lib/config/universities';
import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { CalculationError, fmtCur, fmtNum, num, rows, str } from './helpers';

export function runEducationEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'edu_percentage': {
      const obtained = num(inputs, 'obtained', { min: 0, label: 'Obtained Marks' });
      const total = num(inputs, 'total', { min: 0.0001, label: 'Total Marks' });
      if (obtained > total * 2) {
        throw new CalculationError('Obtained marks appear disproportionately larger than total marks.');
      }
      const pct = (obtained / total) * 100;
      const grade =
        pct >= 90 ? 'A+ / Distinction' : pct >= 75 ? 'A / First Class Distinction' : pct >= 60 ? 'B / First Class' : pct >= 50 ? 'C / Second Class' : pct >= 35 ? 'Pass' : 'Below Pass Threshold';
      return {
        primary: { label: 'Percentage', value: pct, formatted: `${fmtNum(pct, ctx)}%` },
        secondary: [
          { label: 'Marks Obtained', value: obtained, formatted: fmtNum(obtained, ctx) },
          { label: 'Maximum Marks', value: total, formatted: fmtNum(total, ctx) },
          { label: 'Indicative Classification', value: grade, formatted: grade },
        ],
        steps: [
          `Divide obtained marks (${obtained}) by total marks (${total}): ${(obtained / total).toFixed(4)}`,
          `Multiply by 100: ${(obtained / total).toFixed(4)} × 100 = ${fmtNum(pct, ctx)}%`,
        ],
      };
    }

    case 'edu_cgpa_list': {
      const items = rows(inputs, 'items');
      const scale = num(inputs, 'scale', { min: 4, max: 10, defaultVal: Number(params.scale || 10), label: 'Grade Scale' });
      if (items.length === 0) throw new CalculationError('Add at least one subject or semester.');
      let totalWeighted = 0;
      let totalCredits = 0;
      const tableRows: Record<string, string | number>[] = [];

      items.forEach((item, idx) => {
        const name = String(item.name || `Item ${idx + 1}`);
        const credits = Number(item.credits ?? 1);
        const grade = Number(item.grade ?? 0);
        if (!Number.isFinite(credits) || credits <= 0) {
          throw new CalculationError(`Credits for ${name} must be greater than 0.`);
        }
        if (!Number.isFinite(grade) || grade < 0 || grade > scale) {
          throw new CalculationError(`Grade point for ${name} must be between 0 and ${scale}.`);
        }
        const weighted = credits * grade;
        totalWeighted += weighted;
        totalCredits += credits;
        tableRows.push({
          item: name,
          credits: fmtNum(credits, ctx),
          grade: fmtNum(grade, ctx),
          points: fmtNum(weighted, ctx),
        });
      });

      const gpa = totalWeighted / totalCredits;
      const approxPct = scale === 10 ? gpa * 9.5 : (gpa / scale) * 100;
      return {
        primary: { label: String(params.resultLabel || 'CGPA / GPA'), value: gpa, formatted: fmtNum(gpa, ctx) },
        secondary: [
          { label: 'Total Credits', value: totalCredits, formatted: fmtNum(totalCredits, ctx) },
          { label: 'Total Grade Points', value: totalWeighted, formatted: fmtNum(totalWeighted, ctx) },
          {
            label: scale === 10 ? 'Indicative % (×9.5)' : 'Scale Equivalent %',
            value: approxPct,
            formatted: `${fmtNum(approxPct, ctx)}%`,
          },
        ],
        table: {
          title: 'Credit-Weighted Breakdown',
          columns: [
            { key: 'item', label: 'Subject / Semester' },
            { key: 'credits', label: 'Credits', align: 'right' },
            { key: 'grade', label: 'Grade Point', align: 'right' },
            { key: 'points', label: 'Credit × Grade', align: 'right' },
          ],
          rows: tableRows,
        },
        chart: {
          type: 'bar',
          title: 'Grade Point by Entry',
          xKey: 'item',
          data: items.map((it, idx) => ({
            item: String(it.name || `#${idx + 1}`),
            grade: Number(it.grade ?? 0),
          })),
          series: [{ key: 'grade', label: 'Grade Point', color: '#2563eb' }],
        },
        steps: [
          `Sum of (Credits × Grade Point) = ${fmtNum(totalWeighted, ctx)}`,
          `Sum of Credits = ${fmtNum(totalCredits, ctx)}`,
          `Result = ${fmtNum(totalWeighted, ctx)} ÷ ${fmtNum(totalCredits, ctx)} = ${fmtNum(gpa, ctx)} / ${scale}`,
        ],
      };
    }

    case 'edu_gpa_percentage_convert': {
      const direction = String(params.direction || inputs.direction || 'gpa_to_pct');
      const schemeId = str(inputs, 'scheme', String(params.scheme || 'cbse_10'));
      const scheme = UNIVERSITY_SCHEMES[schemeId] || UNIVERSITY_SCHEMES.cbse_10;
      const customMultiplier = inputs.customMultiplier !== undefined && inputs.customMultiplier !== ''
        ? num(inputs, 'customMultiplier', { min: 1, max: 25, label: 'Custom Multiplier' })
        : scheme.multiplier;
      const customOffset = inputs.customOffset !== undefined && inputs.customOffset !== ''
        ? num(inputs, 'customOffset', { min: -50, max: 50, label: 'Custom Offset' })
        : scheme.offset;

      if (direction === 'gpa_to_pct') {
        const scale = num(inputs, 'scale', { min: 4, max: 10, defaultVal: Number(params.scale || scheme.scale), label: 'Scale' });
        const score = num(inputs, 'score', { min: 0, max: scale, label: String(params.inputLabel || 'CGPA / GPA') });
        let pct = 0;
        let formulaUsed = '';
        if (scale === 4) {
          pct = (score / 4) * 100;
          formulaUsed = 'Percentage = (GPA ÷ 4.0) × 100 (Linear US 4.0 equivalency)';
        } else {
          pct = Math.max(0, Math.min(100, score * customMultiplier + customOffset));
          formulaUsed = customOffset === 0
            ? `Percentage = ${score} × ${customMultiplier}`
            : `Percentage = (${score} × ${customMultiplier}) + (${customOffset})`;
        }
        return {
          primary: { label: 'Equivalent Percentage', value: pct, formatted: `${fmtNum(pct, ctx)}%` },
          secondary: [
            { label: 'Input Score', value: score, formatted: `${fmtNum(score, ctx)} / ${scale}` },
            { label: 'Applied Rule', value: scheme.schemeName, formatted: scheme.schemeName },
            { label: '4.0 GPA Estimate', value: (pct / 100) * 4, formatted: fmtNum((pct / 100) * 4, ctx) },
          ],
          formulaUsed,
          steps: [
            `Selected scheme: ${scheme.university} — ${scheme.schemeName}`,
            formulaUsed,
            `Calculated Percentage = ${fmtNum(pct, ctx)}%`,
          ],
          warnings:
            scheme.status === 'configurable-estimate'
              ? [scheme.applicableNotes]
              : undefined,
        };
      } else {
        const pct = num(inputs, 'percentage', { min: 0, max: 100, label: 'Percentage (%)' });
        const scale = num(inputs, 'scale', { min: 4, max: 10, defaultVal: Number(params.scale || 10), label: 'Target Scale' });
        let converted = 0;
        if (scale === 4) {
          converted = (pct / 100) * 4;
        } else {
          converted = Math.min(scale, Math.max(0, (pct - customOffset) / customMultiplier));
        }
        return {
          primary: { label: `Equivalent on ${scale}.0 Scale`, value: converted, formatted: fmtNum(converted, ctx) },
          secondary: [
            { label: 'Percentage Input', value: pct, formatted: `${fmtNum(pct, ctx)}%` },
            { label: 'Target Scale', value: scale, formatted: `${scale}.0` },
          ],
          steps: [
            scale === 4
              ? `Linear 4.0 scale conversion: (${pct} ÷ 100) × 4 = ${fmtNum(converted, ctx)}`
              : `Inverse conversion: (${pct} - (${customOffset})) ÷ ${customMultiplier} = ${fmtNum(converted, ctx)}`,
          ],
        };
      }
    }

    case 'edu_sgpa_to_cgpa': {
      const items = rows(inputs, 'semesters');
      if (items.length === 0) throw new CalculationError('Enter at least one semester SGPA.');
      let sumWeighted = 0;
      let sumCredits = 0;
      items.forEach((row, i) => {
        const sgpa = Number(row.sgpa ?? 0);
        const credits = Number(row.credits ?? 1);
        if (!Number.isFinite(sgpa) || sgpa < 0 || sgpa > 10) {
          throw new CalculationError(`Semester ${i + 1} SGPA must be between 0 and 10.`);
        }
        if (!Number.isFinite(credits) || credits <= 0) {
          throw new CalculationError(`Semester ${i + 1} credits must be positive.`);
        }
        sumWeighted += sgpa * credits;
        sumCredits += credits;
      });
      const cgpa = sumWeighted / sumCredits;
      return {
        primary: { label: 'Cumulative CGPA', value: cgpa, formatted: fmtNum(cgpa, ctx) },
        secondary: [
          { label: 'Semesters Counted', value: items.length, formatted: String(items.length) },
          { label: 'Total Credits', value: sumCredits, formatted: fmtNum(sumCredits, ctx) },
          { label: 'Indicative % (×9.5)', value: cgpa * 9.5, formatted: `${fmtNum(cgpa * 9.5, ctx)}%` },
        ],
        chart: {
          type: 'line',
          title: 'SGPA Trend Across Semesters',
          xKey: 'semester',
          data: items.map((r, i) => ({ semester: String(r.name || `Sem ${i + 1}`), sgpa: Number(r.sgpa ?? 0) })),
          series: [{ key: 'sgpa', label: 'SGPA', color: '#0d9488' }],
        },
        steps: [
          `Total credit-weighted SGPA = ${fmtNum(sumWeighted, ctx)}`,
          `Total credits = ${fmtNum(sumCredits, ctx)}`,
          `CGPA = ${fmtNum(sumWeighted, ctx)} ÷ ${fmtNum(sumCredits, ctx)} = ${fmtNum(cgpa, ctx)}`,
        ],
      };
    }

    case 'edu_cgpa_to_gpa': {
      const cgpa = num(inputs, 'cgpa', { min: 0, max: 10, label: 'CGPA (10-Point)' });
      const targetScale = num(inputs, 'targetScale', { min: 4, max: 5, defaultVal: 4, label: 'Target GPA Scale' });
      const max10 = num(inputs, 'sourceScale', { min: 5, max: 10, defaultVal: 10, label: 'Source Scale' });
      if (cgpa > max10) throw new CalculationError(`CGPA cannot exceed source scale (${max10}).`);
      const gpa = (cgpa / max10) * targetScale;
      return {
        primary: { label: `Equivalent GPA (${targetScale}.0 Scale)`, value: gpa, formatted: fmtNum(gpa, ctx) },
        secondary: [
          { label: 'Input CGPA', value: cgpa, formatted: `${fmtNum(cgpa, ctx)} / ${max10}` },
          { label: 'Proportion', value: (cgpa / max10) * 100, formatted: `${fmtNum((cgpa / max10) * 100, ctx)}%` },
        ],
        steps: [
          `Proportional scaling: (${cgpa} ÷ ${max10}) × ${targetScale} = ${fmtNum(gpa, ctx)}`,
          'Note: Foreign credential evaluators (such as WES) often convert individual course grades rather than applying a flat ratio.',
        ],
      };
    }

    case 'edu_final_grade': {
      const mode = String(params.mode || 'required_final');
      if (mode === 'weighted_grade') {
        const items = rows(inputs, 'items');
        if (items.length === 0) throw new CalculationError('Add at least one assessment.');
        let weightedSum = 0;
        let totalWeight = 0;
        items.forEach((it, idx) => {
          const score = Number(it.score ?? 0);
          const weight = Number(it.weight ?? 0);
          if (!Number.isFinite(score) || score < 0 || score > 100) {
            throw new CalculationError(`Score in row ${idx + 1} must be 0–100.`);
          }
          if (!Number.isFinite(weight) || weight < 0) {
            throw new CalculationError(`Weight in row ${idx + 1} must be >= 0.`);
          }
          weightedSum += score * weight;
          totalWeight += weight;
        });
        if (totalWeight <= 0) throw new CalculationError('Total weight must be greater than 0.');
        const grade = weightedSum / totalWeight;
        return {
          primary: { label: 'Weighted Grade', value: grade, formatted: `${fmtNum(grade, ctx)}%` },
          secondary: [
            { label: 'Total Weight Completed', value: totalWeight, formatted: `${fmtNum(totalWeight, ctx)}%` },
            { label: 'Remaining Weight', value: Math.max(0, 100 - totalWeight), formatted: `${fmtNum(Math.max(0, 100 - totalWeight), ctx)}%` },
          ],
          steps: [
            `Sum of (Score × Weight) = ${fmtNum(weightedSum, ctx)}`,
            `Total Weight = ${fmtNum(totalWeight, ctx)}`,
            `Weighted Average = ${fmtNum(grade, ctx)}%`,
          ],
        };
      }

      // required_final / required_marks
      const currentGrade = num(inputs, 'currentGrade', { min: 0, max: 100, label: 'Current Grade / Marks (%)' });
      const targetGrade = num(inputs, 'targetGrade', { min: 0, max: 100, label: 'Target Overall Grade (%)' });
      const finalWeight = num(inputs, 'finalWeight', { min: 1, max: 99, label: 'Final Exam Weight (%)' });
      const currentWeight = 100 - finalWeight;
      const required = (targetGrade * 100 - currentGrade * currentWeight) / finalWeight;
      const feasible = required <= 100;
      return {
        primary: {
          label: 'Required Final Exam Score',
          value: required,
          formatted: `${fmtNum(required, ctx)}%`,
          badge: required <= 0 ? 'Already Secured' : feasible ? 'Achievable' : 'Above 100% (Needs Extra Credit)',
        },
        secondary: [
          { label: 'Current Weightage', value: currentWeight, formatted: `${fmtNum(currentWeight, ctx)}%` },
          { label: 'Final Exam Weightage', value: finalWeight, formatted: `${fmtNum(finalWeight, ctx)}%` },
          { label: 'Max Possible Grade (if 100% on final)', value: (currentGrade * currentWeight + 100 * finalWeight) / 100, formatted: `${fmtNum((currentGrade * currentWeight + 100 * finalWeight) / 100, ctx)}%` },
        ],
        steps: [
          `Current contribution = ${currentGrade}% × ${currentWeight}% = ${fmtNum((currentGrade * currentWeight) / 100, ctx)} points`,
          `Points needed from final = ${targetGrade} - ${fmtNum((currentGrade * currentWeight) / 100, ctx)} = ${fmtNum(targetGrade - (currentGrade * currentWeight) / 100, ctx)}`,
          `Required score on final = ${fmtNum(required, ctx)}%`,
        ],
      };
    }

    case 'edu_attendance': {
      const attended = num(inputs, 'attended', { min: 0, label: 'Classes Attended' });
      const total = num(inputs, 'total', { min: 1, label: 'Total Classes Held' });
      const targetPct = num(inputs, 'targetPct', { min: 1, max: 99.9, defaultVal: Number(params.defaultTarget || 75), label: 'Required Attendance (%)' });
      if (attended > total) throw new CalculationError('Attended classes cannot exceed total classes held.');

      const currentPct = (attended / total) * 100;
      const targetRatio = targetPct / 100;

      // Classes needed continuously to reach targetPct: (attended + x) / (total + x) >= r => x >= (r*total - attended)/(1 - r)
      const classesNeeded = currentPct < targetPct
        ? Math.ceil((targetRatio * total - attended) / (1 - targetRatio))
        : 0;

      // Classes can miss safely: attended / (total + y) >= r => y <= attended/r - total
      const classesCanMiss = currentPct >= targetPct
        ? Math.floor(attended / targetRatio - total)
        : 0;

      const mode = String(params.mode || 'general');
      const primary =
        mode === 'miss'
          ? { label: 'Classes You Can Miss Safely', value: classesCanMiss, formatted: `${classesCanMiss} classes` }
          : mode === 'required'
          ? { label: 'Classes Needed to Reach Target', value: classesNeeded, formatted: `${classesNeeded} classes` }
          : { label: 'Current Attendance', value: currentPct, formatted: `${fmtNum(currentPct, ctx)}%` };

      return {
        primary,
        secondary: [
          { label: 'Current Attendance %', value: currentPct, formatted: `${fmtNum(currentPct, ctx)}%` },
          { label: 'Target Requirement', value: targetPct, formatted: `${fmtNum(targetPct, ctx)}%` },
          { label: 'Consecutive Classes Needed', value: classesNeeded, formatted: `${classesNeeded} classes` },
          { label: 'Safe Buffer (Can Miss)', value: classesCanMiss, formatted: `${classesCanMiss} classes` },
        ],
        chart: {
          type: 'pie',
          title: 'Attendance Breakdown',
          xKey: 'name',
          data: [
            { name: 'Attended', value: attended },
            { name: 'Missed', value: total - attended },
          ],
          series: [{ key: 'value', label: 'Classes', color: '#2563eb' }],
        },
        steps: [
          `Current % = (${attended} ÷ ${total}) × 100 = ${fmtNum(currentPct, ctx)}%`,
          currentPct < targetPct
            ? `Since ${fmtNum(currentPct, ctx)}% < ${targetPct}%, attend ${classesNeeded} straight classes: (${attended}+${classesNeeded}) ÷ (${total}+${classesNeeded}) = ${fmtNum(((attended + classesNeeded) / (total + classesNeeded)) * 100, ctx)}%`
            : `Since ${fmtNum(currentPct, ctx)}% ≥ ${targetPct}%, you can miss up to ${classesCanMiss} classes while staying at or above ${targetPct}%.`,
        ],
      };
    }

    case 'edu_study_planner': {
      const subjects = num(inputs, 'subjects', { min: 1, max: 30, defaultVal: 5, label: 'Number of Subjects' });
      const hoursPerDay = num(inputs, 'hoursPerDay', { min: 0.5, max: 18, defaultVal: 4, label: 'Study Hours per Day' });
      const days = num(inputs, 'days', { min: 1, max: 365, defaultVal: 30, label: 'Days Available' });
      const totalHours = hoursPerDay * days;
      const perSubject = totalHours / subjects;
      const weeklyHours = hoursPerDay * 7;
      return {
        primary: { label: 'Total Study Hours', value: totalHours, formatted: `${fmtNum(totalHours, ctx)} hrs` },
        secondary: [
          { label: 'Hours per Subject', value: perSubject, formatted: `${fmtNum(perSubject, ctx)} hrs` },
          { label: 'Hours per Week', value: weeklyHours, formatted: `${fmtNum(weeklyHours, ctx)} hrs` },
          { label: 'Daily Time per Subject', value: (hoursPerDay * 60) / subjects, formatted: `${fmtNum((hoursPerDay * 60) / subjects, ctx)} mins` },
        ],
        steps: [
          `Total study time = ${hoursPerDay} hrs/day × ${days} days = ${fmtNum(totalHours, ctx)} hours`,
          `Evenly split across ${subjects} subjects = ${fmtNum(perSubject, ctx)} hours per subject`,
        ],
      };
    }

    case 'edu_reading_wpm': {
      const words = num(inputs, 'words', { min: 1, label: 'Word Count' });
      const wpm = num(inputs, 'wpm', { min: 20, max: 2000, defaultVal: 220, label: 'Reading Speed (WPM)' });
      const minutes = words / wpm;
      const minsWhole = Math.floor(minutes);
      const secs = Math.round((minutes - minsWhole) * 60);
      const mode = String(params.mode || 'reading_time');
      if (mode === 'wpm') {
        const timeMins = num(inputs, 'minutes', { min: 0.1, label: 'Time Spent (Minutes)' });
        const actualWpm = words / timeMins;
        return {
          primary: { label: 'Words Per Minute', value: actualWpm, formatted: `${fmtNum(actualWpm, ctx)} WPM` },
          secondary: [
            { label: 'Total Words', value: words, formatted: fmtNum(words, ctx) },
            { label: 'Time (Minutes)', value: timeMins, formatted: fmtNum(timeMins, ctx) },
          ],
          steps: [`WPM = ${words} words ÷ ${timeMins} min = ${fmtNum(actualWpm, ctx)} WPM`],
        };
      }
      return {
        primary: { label: 'Estimated Reading Time', value: minutes, formatted: `${minsWhole}m ${secs}s` },
        secondary: [
          { label: 'Decimal Minutes', value: minutes, formatted: `${fmtNum(minutes, ctx)} min` },
          { label: 'Speaking Time (~130 WPM)', value: words / 130, formatted: `${fmtNum(words / 130, ctx)} min` },
        ],
        steps: [`Reading time = ${words} words ÷ ${wpm} WPM = ${fmtNum(minutes, ctx)} minutes (${minsWhole}m ${secs}s)`],
      };
    }

    case 'edu_class_rank': {
      const rank = num(inputs, 'rank', { min: 1, label: 'Your Rank (1 = Top)' });
      const totalStudents = num(inputs, 'totalStudents', { min: 1, label: 'Total Students' });
      if (rank > totalStudents) throw new CalculationError('Rank cannot exceed total number of students.');
      const percentile = ((totalStudents - rank) / totalStudents) * 100;
      const topPct = (rank / totalStudents) * 100;
      return {
        primary: { label: 'Percentile', value: percentile, formatted: `${fmtNum(percentile, ctx)}%ile` },
        secondary: [
          { label: 'Top Percentage', value: topPct, formatted: `Top ${fmtNum(topPct, ctx)}%` },
          { label: 'Students Behind You', value: totalStudents - rank, formatted: String(totalStudents - rank) },
        ],
        steps: [
          `Percentile = ((${totalStudents} - ${rank}) ÷ ${totalStudents}) × 100 = ${fmtNum(percentile, ctx)}%`,
          `Top tier = (${rank} ÷ ${totalStudents}) × 100 = Top ${fmtNum(topPct, ctx)}%`,
        ],
      };
    }

    case 'edu_sample_size': {
      const confidence = str(inputs, 'confidence', '95');
      const zMap: Record<string, number> = { '90': 1.645, '95': 1.96, '99': 2.576 };
      const z = zMap[confidence] ?? 1.96;
      const moe = num(inputs, 'marginOfError', { min: 0.1, max: 50, defaultVal: 5, label: 'Margin of Error (%)' }) / 100;
      const p = num(inputs, 'proportion', { min: 1, max: 99, defaultVal: 50, label: 'Expected Proportion (%)' }) / 100;
      const pop = inputs.population ? num(inputs, 'population', { min: 1, label: 'Population Size' }) : 0;

      const n0 = (z * z * p * (1 - p)) / (moe * moe);
      const finalN = pop > 0 ? Math.ceil(n0 / (1 + (n0 - 1) / pop)) : Math.ceil(n0);
      return {
        primary: { label: 'Required Sample Size', value: finalN, formatted: `${finalN} respondents` },
        secondary: [
          { label: 'Z-Score', value: z, formatted: String(z) },
          { label: 'Uncorrected Sample (Infinite Pop.)', value: Math.ceil(n0), formatted: String(Math.ceil(n0)) },
        ],
        steps: [
          `Cochran infinite sample: n₀ = (${z}² × ${p} × ${(1 - p).toFixed(2)}) ÷ ${moe}² = ${fmtNum(n0, ctx)}`,
          pop > 0
            ? `Finite population correction (N=${pop}): n = ${finalN}`
            : `Rounded up to ${finalN}`,
        ],
      };
    }

    case 'edu_scientific_notation': {
      const val = num(inputs, 'value', { label: 'Number' });
      const exp = val === 0 ? 0 : Math.floor(Math.log10(Math.abs(val)));
      const mantissa = val === 0 ? 0 : val / Math.pow(10, exp);
      return {
        primary: { label: 'Scientific Notation', value: val, formatted: `${fmtNum(mantissa, ctx)} × 10^${exp}` },
        secondary: [
          { label: 'E-Notation', value: val.toExponential(ctx.precision), formatted: val.toExponential(Math.min(ctx.precision, 8)) },
          { label: 'Mantissa', value: mantissa, formatted: fmtNum(mantissa, ctx) },
          { label: 'Exponent (Power of 10)', value: exp, formatted: String(exp) },
        ],
        steps: [`${val} = ${fmtNum(mantissa, ctx)} × 10^${exp}`],
      };
    }

    case 'edu_countdown': {
      const targetStr = str(inputs, 'targetDate');
      const startStr = str(inputs, 'startDate') || format(new Date(), 'yyyy-MM-dd');
      const target = parseISO(targetStr);
      const start = parseISO(startStr);
      if (!isValid(target) || !isValid(start)) {
        throw new CalculationError('Please provide valid dates in YYYY-MM-DD format.');
      }
      const days = differenceInCalendarDays(target, start);
      const weeks = Math.floor(Math.abs(days) / 7);
      const remDays = Math.abs(days) % 7;
      return {
        primary: {
          label: String(params.resultLabel || 'Days Remaining'),
          value: days,
          formatted: days >= 0 ? `${days} days` : `${Math.abs(days)} days ago`,
        },
        secondary: [
          { label: 'Weeks + Days', value: `${weeks}w ${remDays}d`, formatted: `${weeks} weeks, ${remDays} days` },
          { label: 'Target Date', value: format(target, 'PPP'), formatted: format(target, 'PPP') },
        ],
        steps: [
          `Start Date: ${format(start, 'yyyy-MM-dd')}`,
          `Target Date: ${format(target, 'yyyy-MM-dd')}`,
          `Difference = ${days} calendar days`,
        ],
      };
    }

    case 'edu_graduation_date': {
      const startStr = str(inputs, 'startDate');
      const years = num(inputs, 'durationYears', { min: 0.5, max: 10, defaultVal: 4, label: 'Program Duration (Years)' });
      const start = parseISO(startStr);
      if (!isValid(start)) throw new CalculationError('Enter a valid start date.');
      const gradDate = addDays(start, Math.round(years * 365.25));
      return {
        primary: { label: 'Estimated Graduation Date', value: format(gradDate, 'yyyy-MM-dd'), formatted: format(gradDate, 'MMMM d, yyyy') },
        secondary: [
          { label: 'Total Days', value: Math.round(years * 365.25), formatted: `${Math.round(years * 365.25)} days` },
          { label: 'Estimated Semesters', value: years * 2, formatted: `${fmtNum(years * 2, ctx)} semesters` },
        ],
        steps: [`Start date ${format(start, 'PPP')} + ${years} years ≈ ${format(gradDate, 'PPP')}`],
      };
    }

    case 'edu_student_cost': {
      const tuition = num(inputs, 'tuition', { min: 0, label: 'Annual Tuition / Living Cost' });
      const years = num(inputs, 'years', { min: 1, max: 10, defaultVal: 4, label: 'Years' });
      const scholarship = num(inputs, 'scholarship', { min: 0, defaultVal: 0, label: 'Annual Scholarship / Aid' });
      const inflation = num(inputs, 'inflation', { min: 0, max: 25, defaultVal: 0, label: 'Annual Increase (%)' }) / 100;
      let totalNet = 0;
      for (let y = 0; y < years; y++) {
        const yrCost = tuition * Math.pow(1 + inflation, y) - scholarship;
        totalNet += Math.max(0, yrCost);
      }
      return {
        primary: { label: 'Total Net Cost', value: totalNet, formatted: fmtCur(totalNet, ctx) },
        secondary: [
          { label: 'Average Annual Net Cost', value: totalNet / years, formatted: fmtCur(totalNet / years, ctx) },
          { label: 'Total Aid Applied', value: scholarship * years, formatted: fmtCur(scholarship * years, ctx) },
        ],
        steps: [`Summed net annual cost over ${years} years with ${(inflation * 100).toFixed(1)}% annual escalation = ${fmtCur(totalNet, ctx)}`],
      };
    }

    default:
      throw new CalculationError(`Unknown education engine: ${engineId}`);
  }
}
