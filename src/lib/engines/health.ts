import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { CalculationError, fmtNum, num, str } from './helpers';

function getHeightCm(inputs: Record<string, unknown>, ctx: CalculationContext): number {
  const unit = str(inputs, 'heightUnit', ctx.unitSystem === 'imperial' ? 'in' : 'cm');
  if (unit === 'ft_in') {
    const ft = num(inputs, 'heightFt', { min: 1, max: 9, defaultVal: 5, label: 'Height (Feet)' });
    const inches = num(inputs, 'heightIn', { min: 0, max: 11.99, defaultVal: 7, label: 'Height (Inches)' });
    return (ft * 12 + inches) * 2.54;
  }
  const h = num(inputs, 'height', { min: 1, label: 'Height' });
  if (unit === 'in') return h * 2.54;
  if (unit === 'm') return h * 100;
  return h;
}

function getWeightKg(inputs: Record<string, unknown>, ctx: CalculationContext): number {
  const unit = str(inputs, 'weightUnit', ctx.unitSystem === 'imperial' ? 'lb' : 'kg');
  const w = num(inputs, 'weight', { min: 1, label: 'Weight' });
  return unit === 'lb' ? w * 0.45359237 : w;
}

export function runHealthEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'hlth_bmi': {
      const hCm = getHeightCm(inputs, ctx);
      const wKg = getWeightKg(inputs, ctx);
      const hM = hCm / 100;
      const bmi = wKg / (hM * hM);
      const category =
        bmi < 18.5
          ? 'Underweight'
          : bmi < 25
          ? 'Normal Weight'
          : bmi < 30
          ? 'Overweight'
          : 'Obese';
      const minHealthy = 18.5 * hM * hM;
      const maxHealthy = 24.9 * hM * hM;
      return {
        primary: { label: 'Body Mass Index (BMI)', value: bmi, formatted: fmtNum(bmi, ctx), badge: category },
        secondary: [
          { label: 'WHO Category', value: category, formatted: category },
          { label: 'Healthy Weight Range (18.5–24.9)', value: `${fmtNum(minHealthy, ctx)}–${fmtNum(maxHealthy, ctx)} kg`, formatted: `${fmtNum(minHealthy, ctx)} – ${fmtNum(maxHealthy, ctx)} kg` },
          { label: 'Ponderal Index', value: wKg / Math.pow(hM, 3), formatted: fmtNum(wKg / Math.pow(hM, 3), ctx) },
        ],
        steps: [
          `Height = ${fmtNum(hM, ctx)} m, Weight = ${fmtNum(wKg, ctx)} kg`,
          `BMI = ${fmtNum(wKg, ctx)} ÷ (${fmtNum(hM, ctx)})² = ${fmtNum(bmi, ctx)} kg/m²`,
        ],
      };
    }

    case 'hlth_calories': {
      const mode = String(params.mode || 'tdee');
      const age = num(inputs, 'age', { min: 10, max: 110, defaultVal: 30, label: 'Age' });
      const sex = str(inputs, 'sex', 'male');
      const hCm = getHeightCm(inputs, ctx);
      const wKg = getWeightKg(inputs, ctx);
      const activity = Number(str(inputs, 'activity', '1.55'));

      // Mifflin-St Jeor Equation
      const bmr = 10 * wKg + 6.25 * hCm - 5 * age + (sex === 'male' ? 5 : -161);
      const tdee = bmr * activity;
      const goalDelta = inputs.calorieChange !== undefined ? num(inputs, 'calorieChange', { min: 0, max: 2000, defaultVal: 500, label: 'Daily Calorie Adjustment' }) : 500;

      if (mode === 'bmr') {
        return {
          primary: { label: 'Basal Metabolic Rate (BMR)', value: bmr, formatted: `${Math.round(bmr)} kcal/day` },
          secondary: [
            { label: 'Sedentary TDEE (×1.2)', value: bmr * 1.2, formatted: `${Math.round(bmr * 1.2)} kcal/day` },
            { label: 'Moderate TDEE (×1.55)', value: bmr * 1.55, formatted: `${Math.round(bmr * 1.55)} kcal/day` },
          ],
          steps: [`Mifflin-St Jeor BMR = 10(${fmtNum(wKg, ctx)}) + 6.25(${fmtNum(hCm, ctx)}) - 5(${age}) ${sex === 'male' ? '+ 5' : '- 161'} = ${Math.round(bmr)} kcal/day`],
        };
      }
      if (mode === 'deficit') {
        const target = Math.max(1000, tdee - goalDelta);
        return {
          primary: { label: 'Target Daily Calories (Deficit)', value: target, formatted: `${Math.round(target)} kcal/day` },
          secondary: [
            { label: 'Maintenance (TDEE)', value: tdee, formatted: `${Math.round(tdee)} kcal/day` },
            { label: 'Est. Weekly Weight Change', value: (goalDelta * 7) / 7700, formatted: `-${fmtNum((goalDelta * 7) / 7700, ctx)} kg/wk` },
          ],
          steps: [`Maintenance ${Math.round(tdee)} kcal - ${goalDelta} kcal deficit = ${Math.round(target)} kcal/day`],
        };
      }
      if (mode === 'surplus') {
        const target = tdee + goalDelta;
        return {
          primary: { label: 'Target Daily Calories (Surplus)', value: target, formatted: `${Math.round(target)} kcal/day` },
          secondary: [
            { label: 'Maintenance (TDEE)', value: tdee, formatted: `${Math.round(tdee)} kcal/day` },
            { label: 'Est. Weekly Weight Change', value: (goalDelta * 7) / 7700, formatted: `+${fmtNum((goalDelta * 7) / 7700, ctx)} kg/wk` },
          ],
          steps: [`Maintenance ${Math.round(tdee)} kcal + ${goalDelta} kcal surplus = ${Math.round(target)} kcal/day`],
        };
      }
      return {
        primary: { label: 'Total Daily Energy Expenditure (TDEE)', value: tdee, formatted: `${Math.round(tdee)} kcal/day` },
        secondary: [
          { label: 'Basal Metabolic Rate (BMR)', value: bmr, formatted: `${Math.round(bmr)} kcal/day` },
          { label: 'Mild Fat Loss (-300 kcal)', value: Math.max(1000, tdee - 300), formatted: `${Math.round(Math.max(1000, tdee - 300))} kcal/day` },
          { label: 'Lean Gain (+300 kcal)', value: tdee + 300, formatted: `${Math.round(tdee + 300)} kcal/day` },
        ],
        steps: [`BMR = ${Math.round(bmr)} kcal/day`, `TDEE = ${Math.round(bmr)} × ${activity} = ${Math.round(tdee)} kcal/day`],
      };
    }

    case 'hlth_body_comp': {
      const mode = String(params.mode || 'ideal_weight');
      if (mode === 'ideal_weight') {
        const hCm = getHeightCm(inputs, ctx);
        const sex = str(inputs, 'sex', 'male');
        const inchesOver5Ft = Math.max(0, hCm / 2.54 - 60);
        const devine = (sex === 'male' ? 50 : 45.5) + 2.3 * inchesOver5Ft;
        const robinson = (sex === 'male' ? 52 : 49) + (sex === 'male' ? 1.9 : 1.7) * inchesOver5Ft;
        return {
          primary: { label: 'Ideal Body Weight (Devine Formula)', value: devine, formatted: `${fmtNum(devine, ctx)} kg (${fmtNum(devine * 2.20462, ctx)} lb)` },
          secondary: [
            { label: 'Robinson Formula', value: robinson, formatted: `${fmtNum(robinson, ctx)} kg` },
            { label: 'BMI 18.5–24.9 Range', value: `${fmtNum(18.5 * Math.pow(hCm / 100, 2), ctx)}–${fmtNum(24.9 * Math.pow(hCm / 100, 2), ctx)} kg`, formatted: `${fmtNum(18.5 * Math.pow(hCm / 100, 2), ctx)} – ${fmtNum(24.9 * Math.pow(hCm / 100, 2), ctx)} kg` },
          ],
          steps: [`Inches over 5 ft = ${fmtNum(inchesOver5Ft, ctx)} in`, `Devine = ${fmtNum(devine, ctx)} kg`],
        };
      }
      if (mode === 'body_fat') {
        const sex = str(inputs, 'sex', 'male');
        const heightCm = num(inputs, 'heightCm', { min: 100, max: 250, label: 'Height (cm)' });
        const neckCm = num(inputs, 'neckCm', { min: 15, max: 80, label: 'Neck Circumference (cm)' });
        const waistCm = num(inputs, 'waistCm', { min: 30, max: 200, label: 'Waist Circumference (cm)' });
        const hipCm = sex === 'female' ? num(inputs, 'hipCm', { min: 40, max: 200, label: 'Hip Circumference (cm)' }) : 0;

        if (waistCm <= neckCm) throw new CalculationError('Waist circumference must exceed neck circumference.');
        const bf =
          sex === 'male'
            ? 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) - 450
            : 495 / (1.29579 - 0.35004 * Math.log10(waistCm + hipCm - neckCm) + 0.221 * Math.log10(heightCm)) - 450;
        const clamped = Math.max(2, Math.min(65, bf));
        return {
          primary: { label: 'Estimated Body Fat % (US Navy)', value: clamped, formatted: `${fmtNum(clamped, ctx)}%` },
          secondary: [
            { label: 'Lean Mass %', value: 100 - clamped, formatted: `${fmtNum(100 - clamped, ctx)}%` },
          ],
          steps: [`Calculated via US Navy circumference method using height (${heightCm} cm), waist (${waistCm} cm), and neck (${neckCm} cm).`],
        };
      }
      if (mode === 'lbm') {
        const hCm = getHeightCm(inputs, ctx);
        const wKg = getWeightKg(inputs, ctx);
        const sex = str(inputs, 'sex', 'male');
        // Boer formula
        const lbm = sex === 'male' ? 0.407 * wKg + 0.267 * hCm - 19.2 : 0.252 * wKg + 0.473 * hCm - 48.3;
        return {
          primary: { label: 'Lean Body Mass (Boer)', value: lbm, formatted: `${fmtNum(lbm, ctx)} kg` },
          secondary: [{ label: 'Estimated Body Fat Mass', value: Math.max(0, wKg - lbm), formatted: `${fmtNum(Math.max(0, wKg - lbm), ctx)} kg` }],
          steps: [`Boer LBM formula = ${fmtNum(lbm, ctx)} kg`],
        };
      }
      if (mode === 'bsa') {
        const hCm = getHeightCm(inputs, ctx);
        const wKg = getWeightKg(inputs, ctx);
        const bsa = Math.sqrt((hCm * wKg) / 3600);
        return {
          primary: { label: 'Body Surface Area (Mosteller)', value: bsa, formatted: `${fmtNum(bsa, ctx)} m²` },
          secondary: [{ label: 'Du Bois Estimate', value: 0.007184 * Math.pow(wKg, 0.425) * Math.pow(hCm, 0.725), formatted: `${fmtNum(0.007184 * Math.pow(wKg, 0.425) * Math.pow(hCm, 0.725), ctx)} m²` }],
          steps: [`Mosteller BSA = √((${fmtNum(hCm, ctx)} × ${fmtNum(wKg, ctx)}) ÷ 3600) = ${fmtNum(bsa, ctx)} m²`],
        };
      }
      // Waist ratios
      const waist = num(inputs, 'waist', { min: 20, label: 'Waist Circumference' });
      const ref = num(inputs, 'reference', { min: 20, label: mode === 'whr' ? 'Hip Circumference' : 'Height' });
      const ratio = waist / ref;
      return {
        primary: { label: mode === 'whr' ? 'Waist-to-Hip Ratio' : 'Waist-to-Height Ratio', value: ratio, formatted: fmtNum(ratio, ctx) },
        secondary: [
          { label: 'Reference Guideline', value: mode === 'whr' ? 'WHO < 0.90 (M) / < 0.85 (F)' : 'Keep < 0.50', formatted: mode === 'whr' ? 'Lower risk < 0.90 (M), < 0.85 (F)' : 'General benchmark < 0.50' },
        ],
        steps: [`Ratio = ${waist} ÷ ${ref} = ${fmtNum(ratio, ctx)}`],
      };
    }

    case 'hlth_macros': {
      const mode = String(params.mode || 'macros');
      if (mode === 'water') {
        const wKg = getWeightKg(inputs, ctx);
        const exerciseMins = num(inputs, 'exerciseMins', { min: 0, max: 360, defaultVal: 30, label: 'Daily Exercise (Minutes)' });
        const liters = wKg * 0.033 + (exerciseMins / 30) * 0.35;
        return {
          primary: { label: 'Daily Water Intake Estimate', value: liters, formatted: `${fmtNum(liters, ctx)} L / day` },
          secondary: [
            { label: 'US Fluid Ounces', value: liters * 33.814, formatted: `${Math.round(liters * 33.814)} fl oz` },
            { label: '250 mL Glasses', value: liters / 0.25, formatted: `${fmtNum(liters / 0.25, ctx)} glasses` },
          ],
          steps: [`Baseline 33 mL/kg (${fmtNum(wKg * 0.033, ctx)} L) + exercise adjustment = ${fmtNum(liters, ctx)} L/day`],
        };
      }
      if (mode === 'protein' || mode === 'carbs' || mode === 'fat') {
        const calories = num(inputs, 'calories', { min: 500, max: 10000, defaultVal: 2000, label: 'Daily Calories (kcal)' });
        const pct = num(inputs, 'percent', { min: 5, max: 85, defaultVal: mode === 'protein' ? 25 : mode === 'carbs' ? 45 : 30, label: 'Calorie Share (%)' });
        const kcalPerGram = mode === 'fat' ? 9 : 4;
        const grams = (calories * (pct / 100)) / kcalPerGram;
        return {
          primary: { label: `Daily ${mode.charAt(0).toUpperCase() + mode.slice(1)} Target`, value: grams, formatted: `${Math.round(grams)} g/day` },
          secondary: [{ label: 'Calories from Macro', value: calories * (pct / 100), formatted: `${Math.round(calories * (pct / 100))} kcal` }],
          steps: [`(${calories} × ${pct}%) ÷ ${kcalPerGram} kcal/g = ${Math.round(grams)} g/day`],
        };
      }
      // Full macros
      const calories = num(inputs, 'calories', { min: 800, max: 10000, label: 'Daily Calorie Target' });
      const pPct = num(inputs, 'proteinPct', { min: 5, max: 70, defaultVal: 30, label: 'Protein (%)' });
      const cPct = num(inputs, 'carbPct', { min: 5, max: 80, defaultVal: 40, label: 'Carbs (%)' });
      const fPct = num(inputs, 'fatPct', { min: 5, max: 80, defaultVal: 30, label: 'Fat (%)' });
      if (Math.abs(pPct + cPct + fPct - 100) > 0.5) {
        throw new CalculationError('Protein, Carbs, and Fat percentages must sum to 100%.');
      }
      const pG = (calories * (pPct / 100)) / 4;
      const cG = (calories * (cPct / 100)) / 4;
      const fG = (calories * (fPct / 100)) / 9;
      return {
        primary: { label: 'Daily Macro Targets', value: calories, formatted: `${Math.round(pG)}g P / ${Math.round(cG)}g C / ${Math.round(fG)}g F` },
        secondary: [
          { label: 'Protein (4 kcal/g)', value: pG, formatted: `${Math.round(pG)} g` },
          { label: 'Carbohydrates (4 kcal/g)', value: cG, formatted: `${Math.round(cG)} g` },
          { label: 'Fats (9 kcal/g)', value: fG, formatted: `${Math.round(fG)} g` },
        ],
        chart: {
          type: 'pie',
          title: 'Calorie Split by Macronutrient',
          xKey: 'name',
          data: [
            { name: 'Protein', value: Math.round(pG * 4) },
            { name: 'Carbs', value: Math.round(cG * 4) },
            { name: 'Fats', value: Math.round(fG * 9) },
          ],
          series: [{ key: 'value', label: 'Calories', color: '#2563eb' }],
        },
        steps: [`Protein = ${Math.round(pG)}g, Carbs = ${Math.round(cG)}g, Fat = ${Math.round(fG)}g`],
      };
    }

    case 'hlth_weight_plan': {
      const current = num(inputs, 'currentWeight', { min: 20, max: 350, label: 'Current Weight (kg)' });
      const target = num(inputs, 'targetWeight', { min: 20, max: 350, label: 'Target Weight (kg)' });
      const weeklyRate = num(inputs, 'weeklyRate', { min: 0.1, max: 2, defaultVal: 0.5, label: 'Weekly Change (kg/week)' });
      const diff = Math.abs(current - target);
      const weeks = diff / weeklyRate;
      const dailyKcalDelta = (weeklyRate * 7700) / 7;
      return {
        primary: { label: 'Estimated Timeline', value: weeks, formatted: `${fmtNum(weeks, ctx)} weeks` },
        secondary: [
          { label: 'Total Weight Change', value: diff, formatted: `${fmtNum(diff, ctx)} kg` },
          { label: 'Daily Calorie Adjustment', value: dailyKcalDelta, formatted: `${Math.round(dailyKcalDelta)} kcal/day` },
        ],
        steps: [`${fmtNum(diff, ctx)} kg ÷ ${weeklyRate} kg/week = ${fmtNum(weeks, ctx)} weeks`],
      };
    }

    case 'hlth_fitness_running': {
      const mode = String(params.mode || 'pace');
      if (mode === 'one_rep_max') {
        const weight = num(inputs, 'weight', { min: 1, label: 'Weight Lifted' });
        const reps = num(inputs, 'reps', { min: 1, max: 30, label: 'Repetitions' });
        const epley = reps === 1 ? weight : weight * (1 + reps / 30);
        const brzycki = reps === 1 ? weight : weight * (36 / (37 - Math.min(reps, 36)));
        return {
          primary: { label: 'Estimated 1-Rep Max (Epley)', value: epley, formatted: fmtNum(epley, ctx) },
          secondary: [
            { label: 'Brzycki Estimate', value: brzycki, formatted: fmtNum(brzycki, ctx) },
            { label: '80% Training Load', value: epley * 0.8, formatted: fmtNum(epley * 0.8, ctx) },
          ],
          steps: [`Epley 1RM = ${weight} × (1 + ${reps} ÷ 30) = ${fmtNum(epley, ctx)}`],
        };
      }
      if (mode === 'workout_volume') {
        const sets = num(inputs, 'sets', { min: 1, label: 'Sets' });
        const reps = num(inputs, 'reps', { min: 1, label: 'Reps per Set' });
        const weight = num(inputs, 'weight', { min: 0, label: 'Weight per Rep' });
        const vol = sets * reps * weight;
        return {
          primary: { label: 'Total Workout Volume', value: vol, formatted: fmtNum(vol, ctx) },
          secondary: [{ label: 'Total Repetitions', value: sets * reps, formatted: String(sets * reps) }],
          steps: [`Volume = ${sets} sets × ${reps} reps × ${weight} = ${fmtNum(vol, ctx)}`],
        };
      }
      if (mode === 'heart_rate') {
        const age = num(inputs, 'age', { min: 10, max: 100, label: 'Age' });
        const restHr = num(inputs, 'restingHr', { min: 35, max: 120, defaultVal: 65, label: 'Resting Heart Rate (bpm)' });
        const maxHr = 208 - 0.7 * age; // Tanaka
        const hrr = maxHr - restHr;
        const zone2Low = Math.round(restHr + hrr * 0.6);
        const zone2High = Math.round(restHr + hrr * 0.7);
        const zone4High = Math.round(restHr + hrr * 0.9);
        return {
          primary: { label: 'Estimated Max Heart Rate (Tanaka)', value: maxHr, formatted: `${Math.round(maxHr)} bpm` },
          secondary: [
            { label: 'Aerobic Zone (60–70% HRR)', value: `${zone2Low}–${zone2High}`, formatted: `${zone2Low} – ${zone2High} bpm` },
            { label: 'Vigorous Peak (90% HRR)', value: zone4High, formatted: `${zone4High} bpm` },
          ],
          steps: [`Tanaka Max HR = 208 - (0.7 × ${age}) = ${Math.round(maxHr)} bpm`, `Karvonen Aerobic Zone = ${zone2Low}–${zone2High} bpm`],
        };
      }
      if (mode === 'activity_calories') {
        const wKg = getWeightKg(inputs, ctx);
        const mins = num(inputs, 'minutes', { min: 1, max: 1440, label: 'Duration (Minutes)' });
        const met = num(inputs, 'met', { min: 1, max: 20, defaultVal: Number(params.defaultMet || 4), label: 'Intensity (MET)' });
        const kcal = (met * 3.5 * wKg * mins) / 200;
        return {
          primary: { label: 'Estimated Calories Burned', value: kcal, formatted: `${Math.round(kcal)} kcal` },
          secondary: [{ label: 'Burn Rate', value: kcal / (mins / 60), formatted: `${Math.round(kcal / (mins / 60))} kcal/hr` }],
          steps: [`Calories = (${met} MET × 3.5 × ${fmtNum(wKg, ctx)} kg × ${mins} min) ÷ 200 = ${Math.round(kcal)} kcal`],
        };
      }
      if (mode === 'steps_distance') {
        const steps = num(inputs, 'steps', { min: 1, label: 'Number of Steps' });
        const strideCm = num(inputs, 'strideCm', { min: 30, max: 150, defaultVal: 76, label: 'Stride Length (cm)' });
        const km = (steps * strideCm) / 100000;
        const miles = km * 0.621371;
        return {
          primary: { label: 'Distance Walked', value: km, formatted: `${fmtNum(km, ctx)} km (${fmtNum(miles, ctx)} mi)` },
          secondary: [{ label: 'Approx. Calories (~0.04 kcal/step)', value: steps * 0.04, formatted: `${Math.round(steps * 0.04)} kcal` }],
          steps: [`${steps} steps × ${strideCm} cm = ${fmtNum(km, ctx)} km`],
        };
      }
      if (mode === 'race_predictor') {
        // Riegel formula: T2 = T1 * (D2 / D1)^1.06
        const d1 = num(inputs, 'knownDistanceKm', { min: 0.1, label: 'Recent Race Distance (km)' });
        const t1 = num(inputs, 'knownTimeMins', { min: 0.5, label: 'Recent Race Time (Minutes)' });
        const d2 = num(inputs, 'targetDistanceKm', { min: 0.1, label: 'Target Race Distance (km)' });
        const t2 = t1 * Math.pow(d2 / d1, 1.06);
        return {
          primary: { label: 'Predicted Race Time', value: t2, formatted: `${Math.floor(t2 / 60)}h ${Math.round(t2 % 60)}m` },
          secondary: [{ label: 'Predicted Pace', value: t2 / d2, formatted: `${fmtNum(t2 / d2, ctx)} min/km` }],
          steps: [`Riegel Formula: ${t1} × (${d2} ÷ ${d1})^1.06 = ${fmtNum(t2, ctx)} minutes`],
        };
      }
      // Running pace / speed
      const distKm = num(inputs, 'distanceKm', { min: 0.01, label: 'Distance (km)' });
      const timeMins = num(inputs, 'timeMinutes', { min: 0.1, label: 'Total Time (Minutes)' });
      const paceMinKm = timeMins / distKm;
      const speedKmh = distKm / (timeMins / 60);
      const pM = Math.floor(paceMinKm);
      const pS = Math.round((paceMinKm - pM) * 60);
      return {
        primary:
          mode === 'speed'
            ? { label: 'Average Running Speed', value: speedKmh, formatted: `${fmtNum(speedKmh, ctx)} km/h` }
            : { label: 'Running Pace', value: paceMinKm, formatted: `${pM}:${String(pS).padStart(2, '0')} min/km` },
        secondary: [
          { label: 'Speed (km/h)', value: speedKmh, formatted: `${fmtNum(speedKmh, ctx)} km/h` },
          { label: 'Speed (mph)', value: speedKmh * 0.621371, formatted: `${fmtNum(speedKmh * 0.621371, ctx)} mph` },
          { label: 'Pace per Mile', value: paceMinKm * 1.60934, formatted: `${fmtNum(paceMinKm * 1.60934, ctx)} min/mi` },
        ],
        steps: [`Pace = ${timeMins} min ÷ ${distKm} km = ${fmtNum(paceMinKm, ctx)} min/km (${fmtNum(speedKmh, ctx)} km/h)`],
      };
    }

    case 'hlth_sleep_pregnancy': {
      const mode = String(params.mode || 'sleep_cycle');
      if (mode === 'sleep_duration') {
        const bed = str(inputs, 'bedTime', '23:00');
        const wake = str(inputs, 'wakeTime', '07:00');
        const [bh, bm] = bed.split(':').map(Number);
        const [wh, wm] = wake.split(':').map(Number);
        let mins = (wh * 60 + wm) - (bh * 60 + bm);
        if (mins <= 0) mins += 1440;
        const hrs = mins / 60;
        return {
          primary: { label: 'Sleep Duration', value: hrs, formatted: `${Math.floor(hrs)}h ${mins % 60}m` },
          secondary: [{ label: '90-Min Cycles', value: mins / 90, formatted: `${fmtNum(mins / 90, ctx)} cycles` }],
          steps: [`From ${bed} to ${wake} = ${Math.floor(hrs)} hours ${mins % 60} minutes`],
        };
      }
      if (mode === 'sleep_cycle') {
        const wake = str(inputs, 'wakeTime', '06:30');
        const [wh, wm] = wake.split(':').map(Number);
        const wakeTotal = wh * 60 + wm;
        const fmtT = (totalM: number) => {
          const m = ((totalM % 1440) + 1440) % 1440;
          return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        };
        const bed5 = fmtT(wakeTotal - 5 * 90 - 15);
        const bed6 = fmtT(wakeTotal - 6 * 90 - 15);
        return {
          primary: { label: 'Optimal Bedtimes (5–6 Cycles)', value: bed6, formatted: `${bed6} (9h) or ${bed5} (7.5h)` },
          secondary: [
            { label: '4 Cycles (6h)', value: fmtT(wakeTotal - 4 * 90 - 15), formatted: fmtT(wakeTotal - 4 * 90 - 15) },
            { label: 'Assumed Fall-Asleep Latency', value: 15, formatted: '15 minutes' },
          ],
          steps: [`Based on 90-minute sleep cycles plus 15 minutes to fall asleep prior to ${wake}.`],
        };
      }
      // Pregnancy / Gestational / Ovulation / Menstrual
      const lmpStr = str(inputs, 'lmpDate');
      const lmp = parseISO(lmpStr);
      if (!isValid(lmp)) throw new CalculationError('Enter a valid date (YYYY-MM-DD).');
      const cycleLen = num(inputs, 'cycleLength', { min: 20, max: 45, defaultVal: 28, label: 'Average Cycle Length (Days)' });

      if (mode === 'ovulation' || mode === 'menstrual') {
        const nextPeriod = addDays(lmp, Math.round(cycleLen));
        const ovulationDay = addDays(nextPeriod, -14);
        const fertileStart = addDays(ovulationDay, -5);
        return {
          primary:
            mode === 'ovulation'
              ? { label: 'Estimated Ovulation Date', value: format(ovulationDay, 'yyyy-MM-dd'), formatted: format(ovulationDay, 'MMMM d, yyyy') }
              : { label: 'Next Expected Period', value: format(nextPeriod, 'yyyy-MM-dd'), formatted: format(nextPeriod, 'MMMM d, yyyy') },
          secondary: [
            { label: 'Fertile Window', value: `${format(fertileStart, 'MMM d')}–${format(ovulationDay, 'MMM d')}`, formatted: `${format(fertileStart, 'MMM d')} – ${format(ovulationDay, 'MMM d, yyyy')}` },
            { label: 'Next Period Estimate', value: format(nextPeriod, 'MMM d, yyyy'), formatted: format(nextPeriod, 'MMMM d, yyyy') },
          ],
          steps: [`Using a ${cycleLen}-day cycle from ${format(lmp, 'PPP')}, ovulation typically occurs ~14 days before next cycle.`],
        };
      }

      const edd = addDays(lmp, 280 + Math.round(cycleLen - 28));
      const today = new Date();
      const gestDays = Math.max(0, differenceInCalendarDays(today, lmp));
      const gestWeeks = Math.floor(gestDays / 7);
      const gestRem = gestDays % 7;
      return {
        primary:
          mode === 'gestational'
            ? { label: 'Estimated Gestational Age', value: gestDays / 7, formatted: `${gestWeeks} weeks, ${gestRem} days` }
            : { label: 'Estimated Due Date (EDD)', value: format(edd, 'yyyy-MM-dd'), formatted: format(edd, 'MMMM d, yyyy') },
        secondary: [
          { label: 'Estimated Due Date', value: format(edd, 'MMM d, yyyy'), formatted: format(edd, 'MMMM d, yyyy') },
          { label: 'Gestational Progress', value: `${gestWeeks}w ${gestRem}d`, formatted: `${gestWeeks} weeks, ${gestRem} days` },
          { label: 'Trimester', value: gestWeeks < 13 ? '1st' : gestWeeks < 27 ? '2nd' : '3rd', formatted: gestWeeks < 13 ? '1st Trimester' : gestWeeks < 27 ? '2nd Trimester' : '3rd Trimester' },
        ],
        steps: [`Naegele's Rule: LMP (${format(lmp, 'PPP')}) + 280 days (adjusted for ${cycleLen}-day cycle) = ${format(edd, 'PPP')}`],
      };
    }

    default:
      throw new CalculationError(`Unknown health engine: ${engineId}`);
  }
}
