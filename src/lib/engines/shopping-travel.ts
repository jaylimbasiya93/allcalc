import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { CalculationError, fmtCur, fmtNum, num, str } from './helpers';

export function runShoppingTravelEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'shop_discount': {
      const mode = String(params.mode || 'discount');
      if (mode === 'bogo') {
        const unitPrice = num(inputs, 'unitPrice', { min: 0.01, label: 'Regular Item Price' });
        const buyQty = num(inputs, 'buyQty', { min: 1, defaultVal: 1, label: 'Buy Quantity' });
        const getFreeQty = num(inputs, 'freeQty', { min: 1, defaultVal: 1, label: 'Free Quantity' });
        const totalCost = unitPrice * buyQty;
        const totalItems = buyQty + getFreeQty;
        const effPrice = totalCost / totalItems;
        const effDiscount = (getFreeQty / totalItems) * 100;
        return {
          primary: { label: 'Effective Price Per Item', value: effPrice, formatted: fmtCur(effPrice, ctx) },
          secondary: [
            { label: 'Effective Discount', value: effDiscount, formatted: `${fmtNum(effDiscount, ctx)}%` },
            { label: 'Total Paid for Bundle', value: totalCost, formatted: fmtCur(totalCost, ctx) },
          ],
          steps: [`Pay ${fmtCur(totalCost, ctx)} for ${totalItems} items ⇒ ${fmtCur(effPrice, ctx)}/item (${fmtNum(effDiscount, ctx)}% off)`],
        };
      }
      if (mode === 'compare') {
        const p1 = num(inputs, 'priceA', { min: 0.01, label: 'Option A Price' });
        const q1 = num(inputs, 'qtyA', { min: 0.001, label: 'Option A Size / Weight' });
        const p2 = num(inputs, 'priceB', { min: 0.01, label: 'Option B Price' });
        const q2 = num(inputs, 'qtyB', { min: 0.001, label: 'Option B Size / Weight' });
        const u1 = p1 / q1;
        const u2 = p2 / q2;
        const winner = u1 <= u2 ? 'Option A' : 'Option B';
        const savingsPct = (Math.abs(u1 - u2) / Math.max(u1, u2)) * 100;
        return {
          primary: { label: 'Better Value Option', value: winner, formatted: `${winner} (${fmtNum(savingsPct, ctx)}% cheaper per unit)` },
          secondary: [
            { label: 'Option A Unit Cost', value: u1, formatted: `${fmtCur(u1, ctx)} / unit` },
            { label: 'Option B Unit Cost', value: u2, formatted: `${fmtCur(u2, ctx)} / unit` },
          ],
          steps: [`Option A = ${fmtCur(u1, ctx)}/unit vs Option B = ${fmtCur(u2, ctx)}/unit ⇒ ${winner} saves ${fmtNum(savingsPct, ctx)}%`],
        };
      }
      if (mode === 'subscription') {
        const monthly = num(inputs, 'monthlyCost', { min: 0, label: 'Monthly Subscription Cost' });
        const count = inputs.count !== undefined ? num(inputs, 'count', { min: 1, defaultVal: 1, label: 'Number of Subscriptions' }) : 1;
        const annual = monthly * 12 * count;
        return {
          primary: { label: 'Annual Subscription Spend', value: annual, formatted: fmtCur(annual, ctx) },
          secondary: [
            { label: 'Monthly Spend', value: monthly * count, formatted: fmtCur(monthly * count, ctx) },
            { label: '5-Year Cumulative Spend', value: annual * 5, formatted: fmtCur(annual * 5, ctx) },
          ],
          steps: [`${fmtCur(monthly, ctx)} × 12 × ${count} = ${fmtCur(annual, ctx)}/year`],
        };
      }
      if (mode === 'cost_per_use') {
        const price = num(inputs, 'price', { min: 0, label: 'Item Purchase Price' });
        const uses = num(inputs, 'uses', { min: 1, label: 'Expected Number of Uses' });
        const cpu = price / uses;
        return {
          primary: { label: 'Cost Per Use', value: cpu, formatted: fmtCur(cpu, ctx) },
          secondary: [{ label: 'Total Expected Uses', value: uses, formatted: String(uses) }],
          steps: [`${fmtCur(price, ctx)} ÷ ${uses} uses = ${fmtCur(cpu, ctx)} per use`],
        };
      }
      if (mode === 'shipping_customs') {
        const weightKg = inputs.weightKg !== undefined ? num(inputs, 'weightKg', { min: 0, defaultVal: 1, label: 'Actual Weight (kg)' }) : 0;
        const lCm = inputs.lengthCm !== undefined ? num(inputs, 'lengthCm', { min: 0, defaultVal: 30, label: 'Length (cm)' }) : 0;
        const wCm = inputs.widthCm !== undefined ? num(inputs, 'widthCm', { min: 0, defaultVal: 20, label: 'Width (cm)' }) : 0;
        const hCm = inputs.heightCm !== undefined ? num(inputs, 'heightCm', { min: 0, defaultVal: 10, label: 'Height (cm)' }) : 0;
        if (params.subMode === 'customs') {
          const itemVal = num(inputs, 'itemValue', { min: 0, label: 'Declared Value (CIF)' });
          const dutyPct = num(inputs, 'dutyRate', { min: 0, max: 200, defaultVal: 10, label: 'Import Duty (%)' }) / 100;
          const taxPct = num(inputs, 'vatRate', { min: 0, max: 50, defaultVal: 18, label: 'Import VAT / GST (%)' }) / 100;
          const duty = itemVal * dutyPct;
          const tax = (itemVal + duty) * taxPct;
          const landed = itemVal + duty + tax;
          return {
            primary: { label: 'Estimated Landed Cost', value: landed, formatted: fmtCur(landed, ctx) },
            secondary: [
              { label: 'Import Duty', value: duty, formatted: fmtCur(duty, ctx) },
              { label: 'Import Tax (on CIF + Duty)', value: tax, formatted: fmtCur(tax, ctx) },
            ],
            steps: [`Duty = ${fmtCur(duty, ctx)}, Tax = ${fmtCur(tax, ctx)}, Total Landed = ${fmtCur(landed, ctx)}`],
          };
        }
        const volWeight = (lCm * wCm * hCm) / 5000;
        const chargeableKg = Math.max(weightKg, volWeight);
        const ratePerKg = num(inputs, 'ratePerKg', { min: 0, defaultVal: 5, label: 'Carrier Rate per kg' });
        const cost = chargeableKg * ratePerKg;
        return {
          primary: { label: 'Estimated Shipping Cost', value: cost, formatted: fmtCur(cost, ctx) },
          secondary: [
            { label: 'Chargeable Weight', value: chargeableKg, formatted: `${fmtNum(chargeableKg, ctx)} kg` },
            { label: 'Volumetric Weight (÷5000)', value: volWeight, formatted: `${fmtNum(volWeight, ctx)} kg` },
          ],
          steps: [`Chargeable weight = max(${weightKg}, ${fmtNum(volWeight, ctx)}) = ${fmtNum(chargeableKg, ctx)} kg × ${fmtCur(ratePerKg, ctx)} = ${fmtCur(cost, ctx)}`],
        };
      }

      // Standard discount / cashback / coupon / tax
      const price = num(inputs, 'price', { min: 0, label: 'Original Price' });
      const discPct = inputs.discountPercent !== undefined ? num(inputs, 'discountPercent', { min: 0, max: 100, defaultVal: 0, label: 'Discount / Cashback (%)' }) : 0;
      const flatCoupon = inputs.flatDiscount !== undefined ? num(inputs, 'flatDiscount', { min: 0, defaultVal: 0, label: 'Extra Flat Coupon' }) : 0;
      const taxPct = inputs.taxRate !== undefined ? num(inputs, 'taxRate', { min: 0, max: 50, defaultVal: 0, label: 'Sales Tax (%)' }) : 0;

      const afterPct = price * (1 - discPct / 100);
      const afterCoupon = Math.max(0, afterPct - flatCoupon);
      const tax = afterCoupon * (taxPct / 100);
      const finalTotal = afterCoupon + tax;
      const savings = price - afterCoupon;

      return {
        primary: { label: 'Final Payable Price', value: finalTotal, formatted: fmtCur(finalTotal, ctx) },
        secondary: [
          { label: 'Total Savings', value: savings, formatted: fmtCur(savings, ctx) },
          { label: 'Tax Amount', value: tax, formatted: fmtCur(tax, ctx) },
        ],
        steps: [`${fmtCur(price, ctx)} - ${discPct}% - ${fmtCur(flatCoupon, ctx)} = ${fmtCur(afterCoupon, ctx)} + ${fmtCur(tax, ctx)} tax = ${fmtCur(finalTotal, ctx)}`],
      };
    }

    case 'trv_fuel_trip': {
      const mode = String(params.mode || 'fuel_cost');
      if (mode === 'ev_vs_petrol') {
        const kmYear = num(inputs, 'annualKm', { min: 100, defaultVal: 15000, label: 'Annual Driving Distance (km)' });
        const petrolKmL = num(inputs, 'petrolEfficiency', { min: 1, max: 100, defaultVal: 15, label: 'Petrol Mileage (km/L)' });
        const petrolPrice = num(inputs, 'petrolPrice', { min: 0.1, defaultVal: 1.5, label: 'Fuel Price per Liter' });
        const evKwhPer100 = num(inputs, 'evConsumption', { min: 5, max: 60, defaultVal: 16, label: 'EV Consumption (kWh / 100 km)' });
        const elecPrice = num(inputs, 'electricityPrice', { min: 0.01, defaultVal: 0.15, label: 'Electricity Tariff per kWh' });

        const annualPetrol = (kmYear / petrolKmL) * petrolPrice;
        const annualEv = ((kmYear / 100) * evKwhPer100) * elecPrice;
        const savings = annualPetrol - annualEv;
        return {
          primary: { label: 'Annual Fuel Savings with EV', value: savings, formatted: fmtCur(savings, ctx) },
          secondary: [
            { label: 'Annual Petrol Cost', value: annualPetrol, formatted: fmtCur(annualPetrol, ctx) },
            { label: 'Annual EV Charging Cost', value: annualEv, formatted: fmtCur(annualEv, ctx) },
            { label: '5-Year Energy Savings', value: savings * 5, formatted: fmtCur(savings * 5, ctx) },
          ],
          steps: [`Petrol = ${fmtCur(annualPetrol, ctx)}/yr vs EV = ${fmtCur(annualEv, ctx)}/yr ⇒ Savings = ${fmtCur(savings, ctx)}/yr`],
        };
      }
      if (mode === 'ev_charge') {
        const batteryKwh = num(inputs, 'batteryKwh', { min: 5, max: 300, label: 'Battery Capacity (kWh)' });
        const startPct = num(inputs, 'startPercent', { min: 0, max: 99, defaultVal: 20, label: 'Current Charge (%)' });
        const targetPct = num(inputs, 'targetPercent', { min: startPct + 1, max: 100, defaultVal: 80, label: 'Target Charge (%)' });
        const tariff = num(inputs, 'tariff', { min: 0.01, label: 'Electricity Price per kWh' });
        const eff = 0.9; // 90% charging efficiency
        const kwhNeeded = (batteryKwh * ((targetPct - startPct) / 100)) / eff;
        const cost = kwhNeeded * tariff;
        return {
          primary: { label: 'Estimated Charging Cost', value: cost, formatted: fmtCur(cost, ctx) },
          secondary: [
            { label: 'Energy Drawn (incl. 10% loss)', value: kwhNeeded, formatted: `${fmtNum(kwhNeeded, ctx)} kWh` },
          ],
          steps: [`Energy = ${batteryKwh} × ${(targetPct - startPct)}% ÷ 0.90 = ${fmtNum(kwhNeeded, ctx)} kWh × ${fmtCur(tariff, ctx)} = ${fmtCur(cost, ctx)}`],
        };
      }
      if (mode === 'ev_range') {
        const batteryKwh = num(inputs, 'batteryKwh', { min: 5, label: 'Usable Battery (kWh)' });
        const whPerKm = num(inputs, 'whPerKm', { min: 50, max: 500, defaultVal: 160, label: 'Consumption (Wh / km)' });
        const socPct = num(inputs, 'socPercent', { min: 1, max: 100, defaultVal: 100, label: 'State of Charge (%)' });
        const rangeKm = ((batteryKwh * (socPct / 100)) * 1000) / whPerKm;
        return {
          primary: { label: 'Estimated EV Range', value: rangeKm, formatted: `${fmtNum(rangeKm, ctx)} km (${fmtNum(rangeKm * 0.621371, ctx)} mi)` },
          secondary: [{ label: 'Efficiency', value: 1000 / whPerKm, formatted: `${fmtNum(1000 / whPerKm, ctx)} km/kWh` }],
          steps: [`Range = (${batteryKwh} kWh × ${socPct}% × 1000) ÷ ${whPerKm} Wh/km = ${fmtNum(rangeKm, ctx)} km`],
        };
      }
      if (mode === 'mileage' || mode === 'fuel_consumption') {
        const distKm = num(inputs, 'distanceKm', { min: 0.1, label: 'Distance Driven (km)' });
        const liters = num(inputs, 'fuelLiters', { min: 0.01, label: 'Fuel Used (Liters)' });
        const kmPerL = distKm / liters;
        const lPer100Km = (liters / distKm) * 100;
        const mpgUs = kmPerL * 2.35215;
        return {
          primary:
            mode === 'fuel_consumption'
              ? { label: 'Fuel Consumption', value: lPer100Km, formatted: `${fmtNum(lPer100Km, ctx)} L/100km` }
              : { label: 'Fuel Economy (Mileage)', value: kmPerL, formatted: `${fmtNum(kmPerL, ctx)} km/L` },
          secondary: [
            { label: 'Liters per 100 km', value: lPer100Km, formatted: `${fmtNum(lPer100Km, ctx)} L/100km` },
            { label: 'US MPG', value: mpgUs, formatted: `${fmtNum(mpgUs, ctx)} mpg` },
          ],
          steps: [`${distKm} km ÷ ${liters} L = ${fmtNum(kmPerL, ctx)} km/L (${fmtNum(lPer100Km, ctx)} L/100km)`],
        };
      }
      if (mode === 'fuel_eff_convert') {
        const val = num(inputs, 'value', { min: 0.01, label: 'Fuel Efficiency Value' });
        const from = str(inputs, 'fromUnit', 'kmpl');
        const kmpl = from === 'kmpl' ? val : from === 'l100' ? 100 / val : from === 'mpg_us' ? val / 2.352145 : val / 2.82481;
        return {
          primary: { label: 'Fuel Economy (km/L)', value: kmpl, formatted: `${fmtNum(kmpl, ctx)} km/L` },
          secondary: [
            { label: 'L / 100 km', value: 100 / kmpl, formatted: `${fmtNum(100 / kmpl, ctx)} L/100km` },
            { label: 'MPG (US)', value: kmpl * 2.352145, formatted: `${fmtNum(kmpl * 2.352145, ctx)} mpg` },
            { label: 'MPG (UK)', value: kmpl * 2.82481, formatted: `${fmtNum(kmpl * 2.82481, ctx)} mpg` },
          ],
          steps: [`Converted ${val} (${from}) = ${fmtNum(kmpl, ctx)} km/L = ${fmtNum(100 / kmpl, ctx)} L/100km`],
        };
      }
      // Fuel cost / trip cost
      const distKm = num(inputs, 'distanceKm', { min: 0, label: 'Trip Distance (km)' });
      const mileageKmL = num(inputs, 'efficiency', { min: 0.5, defaultVal: 15, label: 'Mileage (km/L)' });
      const fuelPrice = num(inputs, 'fuelPrice', { min: 0, label: 'Fuel Price per Liter' });
      const extraCost = inputs.otherCosts !== undefined ? num(inputs, 'otherCosts', { min: 0, defaultVal: 0, label: 'Tolls / Hotel / Food' }) : 0;
      const liters = distKm / mileageKmL;
      const fuelCost = liters * fuelPrice;
      const total = fuelCost + extraCost;
      return {
        primary: { label: extraCost > 0 ? 'Total Trip Cost' : 'Estimated Fuel Cost', value: total, formatted: fmtCur(total, ctx) },
        secondary: [
          { label: 'Fuel Needed', value: liters, formatted: `${fmtNum(liters, ctx)} L` },
          { label: 'Fuel Cost', value: fuelCost, formatted: fmtCur(fuelCost, ctx) },
          { label: 'Cost per km', value: distKm > 0 ? total / distKm : 0, formatted: fmtCur(distKm > 0 ? total / distKm : 0, ctx) },
        ],
        steps: [`Fuel = ${distKm} km ÷ ${mileageKmL} km/L = ${fmtNum(liters, ctx)} L × ${fmtCur(fuelPrice, ctx)} = ${fmtCur(fuelCost, ctx)}`],
      };
    }

    case 'trv_auto_math': {
      const mode = String(params.mode || 'distance_convert');
      if (mode === 'distance_convert') {
        const val = num(inputs, 'value', { min: 0, label: 'Distance' });
        const dir = String(params.direction || 'mi_to_km');
        const out = dir === 'mi_to_km' ? val * 1.609344 : val / 1.609344;
        return {
          primary: { label: dir === 'mi_to_km' ? 'Kilometers' : 'Miles', value: out, formatted: `${fmtNum(out, ctx)} ${dir === 'mi_to_km' ? 'km' : 'mi'}` },
          secondary: [{ label: 'Conversion Factor', value: 1.609344, formatted: '1 mile = 1.609344 km' }],
          steps: [dir === 'mi_to_km' ? `${val} mi × 1.609344 = ${fmtNum(out, ctx)} km` : `${val} km ÷ 1.609344 = ${fmtNum(out, ctx)} mi`],
        };
      }
      if (mode === 'speed_time') {
        const dist = num(inputs, 'distanceKm', { min: 0, label: 'Distance (km)' });
        const timeHrs = inputs.hours !== undefined ? num(inputs, 'hours', { min: 0.01, label: 'Travel Time (Hours)' }) : 0;
        const speedKmh = inputs.speedKmh !== undefined ? num(inputs, 'speedKmh', { min: 1, label: 'Speed (km/h)' }) : 0;
        if (params.solveFor === 'time') {
          const hrs = dist / speedKmh;
          return {
            primary: { label: 'Estimated Travel Time', value: hrs, formatted: `${Math.floor(hrs)}h ${Math.round((hrs % 1) * 60)}m` },
            secondary: [{ label: 'Decimal Hours', value: hrs, formatted: `${fmtNum(hrs, ctx)} hrs` }],
            steps: [`Time = ${dist} km ÷ ${speedKmh} km/h = ${fmtNum(hrs, ctx)} hours`],
          };
        }
        const spd = dist / timeHrs;
        return {
          primary: { label: 'Average Speed', value: spd, formatted: `${fmtNum(spd, ctx)} km/h (${fmtNum(spd * 0.621371, ctx)} mph)` },
          secondary: [{ label: 'Meters / Second', value: spd / 3.6, formatted: `${fmtNum(spd / 3.6, ctx)} m/s` }],
          steps: [`Speed = ${dist} km ÷ ${timeHrs} hrs = ${fmtNum(spd, ctx)} km/h`],
        };
      }
      if (mode === 'depreciation') {
        const price = num(inputs, 'purchasePrice', { min: 1, label: 'Vehicle Purchase Price' });
        const depRate = num(inputs, 'annualDepreciation', { min: 1, max: 60, defaultVal: 15, label: 'Annual Depreciation (%)' }) / 100;
        const years = num(inputs, 'years', { min: 1, max: 30, defaultVal: 5, label: 'Years Owned' });
        const resale = price * Math.pow(1 - depRate, years);
        return {
          primary: { label: `Estimated Value After ${years} Yrs`, value: resale, formatted: fmtCur(resale, ctx) },
          secondary: [
            { label: 'Total Value Lost', value: price - resale, formatted: fmtCur(price - resale, ctx) },
            { label: 'Monthly Depreciation Avg', value: (price - resale) / (years * 12), formatted: fmtCur((price - resale) / (years * 12), ctx) },
          ],
          steps: [`Resale = ${fmtCur(price, ctx)} × (1 - ${(depRate * 100).toFixed(0)}%)^${years} = ${fmtCur(resale, ctx)}`],
        };
      }
      if (mode === 'tyre_size') {
        // e.g. 205/55 R16
        const widthMm = num(inputs, 'widthMm', { min: 100, max: 400, defaultVal: 205, label: 'Tyre Width (mm)' });
        const aspect = num(inputs, 'aspectRatio', { min: 20, max: 90, defaultVal: 55, label: 'Aspect Ratio (%)' });
        const rimIn = num(inputs, 'rimInches', { min: 10, max: 26, defaultVal: 16, label: 'Rim Diameter (Inches)' });
        const sidewallMm = widthMm * (aspect / 100);
        const diameterMm = rimIn * 25.4 + 2 * sidewallMm;
        const circumferenceMm = Math.PI * diameterMm;
        const revsPerKm = 1_000_000 / circumferenceMm;
        return {
          primary: { label: 'Overall Tyre Diameter', value: diameterMm, formatted: `${fmtNum(diameterMm, ctx)} mm (${fmtNum(diameterMm / 25.4, ctx)} in)` },
          secondary: [
            { label: 'Sidewall Height', value: sidewallMm, formatted: `${fmtNum(sidewallMm, ctx)} mm` },
            { label: 'Circumference', value: circumferenceMm, formatted: `${fmtNum(circumferenceMm, ctx)} mm` },
            { label: 'Revolutions / km', value: revsPerKm, formatted: `${Math.round(revsPerKm)} rev/km` },
          ],
          steps: [`Sidewall = ${widthMm} × ${aspect}% = ${fmtNum(sidewallMm, ctx)} mm`, `Diameter = (${rimIn} × 25.4) + 2(${fmtNum(sidewallMm, ctx)}) = ${fmtNum(diameterMm, ctx)} mm`],
        };
      }
      if (mode === 'towing') {
        const gvwr = num(inputs, 'gvwr', { min: 500, label: 'GVWR (Max Loaded Vehicle Weight kg)' });
        const curb = num(inputs, 'curbWeight', { min: 500, label: 'Vehicle Curb Weight (kg)' });
        const gcwr = num(inputs, 'gcwr', { min: 1000, label: 'GCWR (Gross Combined Rating kg)' });
        const payload = Math.max(0, gvwr - curb);
        const maxTow = Math.max(0, gcwr - gvwr);
        return {
          primary: { label: 'Max Towing Capacity (Est.)', value: maxTow, formatted: `${fmtNum(maxTow, ctx)} kg (${fmtNum(maxTow * 2.20462, ctx)} lb)` },
          secondary: [{ label: 'Max Payload Capacity', value: payload, formatted: `${fmtNum(payload, ctx)} kg` }],
          steps: [`Estimated Tow Capacity = GCWR (${gcwr}) - GVWR (${gvwr}) = ${fmtNum(maxTow, ctx)} kg`],
        };
      }
      if (mode === 'taxi_parking') {
        const base = num(inputs, 'baseFare', { min: 0, defaultVal: 3, label: 'Base / Entry Fare' });
        const units = num(inputs, 'units', { min: 0, label: 'Distance (km) or Hours' });
        const rate = num(inputs, 'ratePerUnit', { min: 0, label: 'Rate per km / Hour' });
        const extra = inputs.surcharge ? num(inputs, 'surcharge', { min: 0, defaultVal: 0, label: 'Surcharge / Tolls' }) : 0;
        const total = base + units * rate + extra;
        return {
          primary: { label: 'Estimated Fare / Fee', value: total, formatted: fmtCur(total, ctx) },
          secondary: [{ label: 'Distance / Time Charge', value: units * rate, formatted: fmtCur(units * rate, ctx) }],
          steps: [`${fmtCur(base, ctx)} + (${units} × ${fmtCur(rate, ctx)}) + ${fmtCur(extra, ctx)} = ${fmtCur(total, ctx)}`],
        };
      }
      // Baggage / Car ownership / Travel currency budget
      const fixed = num(inputs, 'fixed', { min: 0, defaultVal: 0, label: 'Fixed / Base Amount' });
      const variable = num(inputs, 'variable', { min: 0, defaultVal: 0, label: 'Variable / Daily Cost' });
      const count = num(inputs, 'count', { min: 1, defaultVal: 1, label: 'Days / Months / Items' });
      const total = fixed + variable * count;
      return {
        primary: { label: 'Total Estimated Cost / Weight', value: total, formatted: params.isWeight ? `${fmtNum(total, ctx)} kg` : fmtCur(total, ctx) },
        secondary: [{ label: 'Per Unit / Day', value: total / count, formatted: params.isWeight ? `${fmtNum(total / count, ctx)} kg` : fmtCur(total / count, ctx) }],
        steps: [`${fixed} + (${variable} × ${count}) = ${fmtNum(total, ctx)}`],
      };
    }

    default:
      throw new CalculationError(`Unknown shopping/travel engine: ${engineId}`);
  }
}
