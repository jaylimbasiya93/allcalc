import { AREA_UNITS, LENGTH_UNITS, convertUnit } from '@/lib/config/units';
import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { CalculationError, fmtCur, fmtNum, num, str } from './helpers';

function toMeters(val: number, unit: string): number {
  const m = convertUnit(val, unit, 'm', LENGTH_UNITS);
  if (!Number.isFinite(m)) throw new CalculationError(`Unsupported length unit: ${unit}`);
  return m;
}

export function runConstructionEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    case 'con_paint': {
      const unit = str(inputs, 'lengthUnit', ctx.unitSystem === 'imperial' ? 'ft' : 'm');
      const length = toMeters(num(inputs, 'length', { min: 0.1, label: 'Room / Wall Length' }), unit);
      const width = inputs.width !== undefined ? toMeters(num(inputs, 'width', { min: 0.1, label: 'Room Width' }), unit) : 0;
      const height = toMeters(num(inputs, 'height', { min: 0.1, label: 'Wall Height' }), unit);
      const coats = num(inputs, 'coats', { min: 1, max: 6, defaultVal: 2, label: 'Number of Coats' });
      const doors = num(inputs, 'doors', { min: 0, max: 20, defaultVal: 1, label: 'Doors (approx 1.9 m² each)' });
      const windows = num(inputs, 'windows', { min: 0, max: 40, defaultVal: 2, label: 'Windows (approx 1.5 m² each)' });
      const coverageSqmPerL = num(inputs, 'coverage', { min: 2, max: 30, defaultVal: 10, label: 'Paint Coverage (m² / Liter)' });
      const wastagePct = num(inputs, 'wastage', { min: 0, max: 30, defaultVal: 10, label: 'Wastage Buffer (%)' });

      const wallAreaSqm = width > 0 ? 2 * (length + width) * height : length * height;
      const netAreaSqm = Math.max(0.5, wallAreaSqm - doors * 1.9 - windows * 1.5);
      const totalPaintArea = netAreaSqm * coats;
      const litersNeeded = (totalPaintArea / coverageSqmPerL) * (1 + wastagePct / 100);
      const gallonsUs = litersNeeded * 0.264172;

      return {
        primary: { label: 'Paint Required (Incl. Wastage)', value: litersNeeded, formatted: `${fmtNum(litersNeeded, ctx)} L (${fmtNum(gallonsUs, ctx)} US gal)` },
        secondary: [
          { label: 'Net Paintable Wall Area', value: netAreaSqm, formatted: `${fmtNum(netAreaSqm, ctx)} m² (${fmtNum(netAreaSqm * 10.7639, ctx)} ft²)` },
          { label: `Total Coverage (${coats} coats)`, value: totalPaintArea, formatted: `${fmtNum(totalPaintArea, ctx)} m²` },
          { label: 'Wastage Allowance', value: wastagePct, formatted: `${wastagePct}%` },
        ],
        steps: [
          `Gross wall area = ${fmtNum(wallAreaSqm, ctx)} m² minus ${doors} door(s) & ${windows} window(s) = ${fmtNum(netAreaSqm, ctx)} m²`,
          `Total paintable area (${coats} coats) = ${fmtNum(totalPaintArea, ctx)} m²`,
          `Volume = (${fmtNum(totalPaintArea, ctx)} ÷ ${coverageSqmPerL}) × (1 + ${wastagePct}%) = ${fmtNum(litersNeeded, ctx)} liters`,
        ],
      };
    }

    case 'con_concrete_cement': {
      const unit = str(inputs, 'lengthUnit', ctx.unitSystem === 'imperial' ? 'ft' : 'm');
      const l = toMeters(num(inputs, 'length', { min: 0.05, label: 'Length' }), unit);
      const w = toMeters(num(inputs, 'width', { min: 0.05, label: 'Width' }), unit);
      const d = toMeters(num(inputs, 'thickness', { min: 0.01, label: 'Thickness / Depth' }), unit === 'ft' ? 'in' : 'm');
      const wastagePct = num(inputs, 'wastage', { min: 0, max: 30, defaultVal: 10, label: 'Wastage (%)' });

      const wetVolM3 = l * w * d * (1 + wastagePct / 100);
      const dryVolM3 = wetVolM3 * 1.54; // standard dry volume factor for concrete
      // M20 1:1.5:3 mix => sum = 5.5
      const cementM3 = dryVolM3 / 5.5;
      const cementBags50kg = cementM3 / 0.0347; // 50kg bag ≈ 0.0347 m3
      const sandM3 = cementM3 * 1.5;
      const aggM3 = cementM3 * 3;
      const mode = String(params.mode || 'concrete');

      if (mode === 'cement') {
        return {
          primary: { label: '50 kg Cement Bags Needed (1:1.5:3 M20)', value: Math.ceil(cementBags50kg), formatted: `${Math.ceil(cementBags50kg)} bags (50 kg)` },
          secondary: [
            { label: 'Sand Volume', value: sandM3, formatted: `${fmtNum(sandM3, ctx)} m³` },
            { label: 'Aggregate Volume', value: aggM3, formatted: `${fmtNum(aggM3, ctx)} m³` },
            { label: 'Wet Concrete Volume', value: wetVolM3, formatted: `${fmtNum(wetVolM3, ctx)} m³` },
          ],
          steps: [`Wet Vol = ${fmtNum(wetVolM3, ctx)} m³, Dry Vol (×1.54) = ${fmtNum(dryVolM3, ctx)} m³, Cement Bags = ${Math.ceil(cementBags50kg)}`],
        };
      }
      return {
        primary: { label: 'Concrete Volume Needed', value: wetVolM3, formatted: `${fmtNum(wetVolM3, ctx)} m³ (${fmtNum(wetVolM3 * 1.30795, ctx)} yd³)` },
        secondary: [
          { label: 'Cubic Feet', value: wetVolM3 * 35.3147, formatted: `${fmtNum(wetVolM3 * 35.3147, ctx)} ft³` },
          { label: 'Est. 50 kg Cement Bags (M20)', value: Math.ceil(cementBags50kg), formatted: `${Math.ceil(cementBags50kg)} bags` },
          { label: 'Est. 80 lb Pre-Mix Bags', value: Math.ceil((wetVolM3 * 35.3147) / 0.6), formatted: `${Math.ceil((wetVolM3 * 35.3147) / 0.6)} bags` },
        ],
        steps: [
          `Volume = ${fmtNum(l, ctx)}m × ${fmtNum(w, ctx)}m × ${fmtNum(d, ctx)}m × (1 + ${wastagePct}%) = ${fmtNum(wetVolM3, ctx)} m³`,
        ],
      };
    }

    case 'con_bricks': {
      const wallLen = num(inputs, 'wallLength', { min: 0.1, label: 'Wall Length (m)' });
      const wallHt = num(inputs, 'wallHeight', { min: 0.1, label: 'Wall Height (m)' });
      const wallThick = num(inputs, 'wallThickness', { min: 0.05, max: 1, defaultVal: 0.23, label: 'Wall Thickness (m)' });
      const brickL = num(inputs, 'brickLength', { min: 0.05, defaultVal: 0.19, label: 'Brick Length (m)' });
      const brickW = num(inputs, 'brickWidth', { min: 0.05, defaultVal: 0.09, label: 'Brick Width (m)' });
      const brickH = num(inputs, 'brickHeight', { min: 0.03, defaultVal: 0.09, label: 'Brick Height (m)' });
      const mortarM = 0.01; // 10mm mortar joint
      const wastage = num(inputs, 'wastage', { min: 0, max: 25, defaultVal: 5, label: 'Wastage (%)' });

      const wallVol = wallLen * wallHt * wallThick;
      const brickWithMortarVol = (brickL + mortarM) * (brickW + mortarM) * (brickH + mortarM);
      const bricks = Math.ceil((wallVol / brickWithMortarVol) * (1 + wastage / 100));
      const mortarVol = wallVol - (wallVol / brickWithMortarVol) * (brickL * brickW * brickH);
      return {
        primary: { label: 'Estimated Bricks Required', value: bricks, formatted: `${bricks.toLocaleString()} bricks` },
        secondary: [
          { label: 'Wall Volume', value: wallVol, formatted: `${fmtNum(wallVol, ctx)} m³` },
          { label: 'Estimated Wet Mortar', value: Math.max(0, mortarVol), formatted: `${fmtNum(Math.max(0, mortarVol), ctx)} m³` },
        ],
        steps: [
          `Wall Volume = ${fmtNum(wallVol, ctx)} m³`,
          `Nominal brick + 10mm mortar volume = ${brickWithMortarVol.toFixed(6)} m³`,
          `Bricks (incl. ${wastage}% wastage) = ${bricks}`,
        ],
      };
    }

    case 'con_tile_flooring': {
      const unit = str(inputs, 'lengthUnit', ctx.unitSystem === 'imperial' ? 'ft' : 'm');
      const roomL = toMeters(num(inputs, 'length', { min: 0.1, label: 'Room Length' }), unit);
      const roomW = toMeters(num(inputs, 'width', { min: 0.1, label: 'Room Width' }), unit);
      const wastage = num(inputs, 'wastage', { min: 0, max: 35, defaultVal: 10, label: 'Wastage (%)' });
      const areaSqm = roomL * roomW;
      const areaWithWaste = areaSqm * (1 + wastage / 100);
      const costPerSqm = inputs.costPerUnit !== undefined ? num(inputs, 'costPerUnit', { min: 0, defaultVal: 0, label: 'Material Cost per m²' }) : 0;

      const mode = String(params.mode || 'flooring');
      if (mode === 'tile') {
        const tileLcm = num(inputs, 'tileLengthCm', { min: 5, defaultVal: 60, label: 'Tile Length (cm)' });
        const tileWcm = num(inputs, 'tileWidthCm', { min: 5, defaultVal: 60, label: 'Tile Width (cm)' });
        const tileAreaSqm = (tileLcm / 100) * (tileWcm / 100);
        const tilesNeeded = Math.ceil(areaWithWaste / tileAreaSqm);
        return {
          primary: { label: 'Tiles Required (Incl. Wastage)', value: tilesNeeded, formatted: `${tilesNeeded} tiles` },
          secondary: [
            { label: 'Net Floor Area', value: areaSqm, formatted: `${fmtNum(areaSqm, ctx)} m² (${fmtNum(areaSqm * 10.7639, ctx)} ft²)` },
            { label: 'Total Area w/ Wastage', value: areaWithWaste, formatted: `${fmtNum(areaWithWaste, ctx)} m²` },
          ],
          steps: [`Room Area = ${fmtNum(areaSqm, ctx)} m², +${wastage}% = ${fmtNum(areaWithWaste, ctx)} m² ÷ ${tileAreaSqm.toFixed(3)} m²/tile = ${tilesNeeded} tiles`],
        };
      }
      if (mode === 'wallpaper') {
        const rollW = num(inputs, 'rollWidthCm', { min: 20, defaultVal: 53, label: 'Roll Width (cm)' }) / 100;
        const rollL = num(inputs, 'rollLengthM', { min: 1, defaultVal: 10, label: 'Roll Length (m)' });
        const rollArea = rollW * rollL;
        const rolls = Math.ceil(areaWithWaste / rollArea);
        return {
          primary: { label: 'Wallpaper Rolls Needed', value: rolls, formatted: `${rolls} rolls` },
          secondary: [
            { label: 'Surface Area', value: areaSqm, formatted: `${fmtNum(areaSqm, ctx)} m²` },
            { label: 'Coverage per Roll', value: rollArea, formatted: `${fmtNum(rollArea, ctx)} m²` },
          ],
          steps: [`Wall Area w/ ${wastage}% pattern repeat wastage = ${fmtNum(areaWithWaste, ctx)} m² ÷ ${fmtNum(rollArea, ctx)} m²/roll = ${rolls} rolls`],
        };
      }
      return {
        primary: { label: 'Material Area Required', value: areaWithWaste, formatted: `${fmtNum(areaWithWaste, ctx)} m² (${fmtNum(areaWithWaste * 10.7639, ctx)} ft²)` },
        secondary: [
          { label: 'Net Area', value: areaSqm, formatted: `${fmtNum(areaSqm, ctx)} m²` },
          ...(costPerSqm > 0 ? [{ label: 'Estimated Material Cost', value: areaWithWaste * costPerSqm, formatted: fmtCur(areaWithWaste * costPerSqm, ctx) }] : []),
        ],
        steps: [`${fmtNum(roomL, ctx)}m × ${fmtNum(roomW, ctx)}m = ${fmtNum(areaSqm, ctx)} m²; +${wastage}% wastage = ${fmtNum(areaWithWaste, ctx)} m²`],
      };
    }

    case 'con_bulk_material': {
      // Gravel, Sand, Mulch, Soil
      const unit = str(inputs, 'lengthUnit', ctx.unitSystem === 'imperial' ? 'ft' : 'm');
      const l = toMeters(num(inputs, 'length', { min: 0.1, label: 'Length' }), unit);
      const w = toMeters(num(inputs, 'width', { min: 0.1, label: 'Width' }), unit);
      const depthCm = num(inputs, 'depthCm', { min: 0.5, defaultVal: 10, label: 'Depth (cm)' });
      const densityKgM3 = num(inputs, 'density', { min: 100, max: 3000, defaultVal: Number(params.density || 1600), label: 'Bulk Density (kg/m³)' });
      const volM3 = l * w * (depthCm / 100);
      const tonnes = (volM3 * densityKgM3) / 1000;
      return {
        primary: { label: 'Required Volume', value: volM3, formatted: `${fmtNum(volM3, ctx)} m³ (${fmtNum(volM3 * 1.30795, ctx)} yd³)` },
        secondary: [
          { label: 'Estimated Weight', value: tonnes, formatted: `${fmtNum(tonnes, ctx)} metric tonnes (${fmtNum(tonnes * 2204.62, ctx)} lb)` },
          { label: 'Cubic Feet', value: volM3 * 35.3147, formatted: `${fmtNum(volM3 * 35.3147, ctx)} ft³` },
        ],
        steps: [`Area (${fmtNum(l * w, ctx)} m²) × Depth (${depthCm / 100} m) = ${fmtNum(volM3, ctx)} m³ × ${densityKgM3} kg/m³ = ${fmtNum(tonnes, ctx)} t`],
      };
    }

    case 'con_area_volume': {
      const mode = String(params.mode || 'area');
      if (mode === 'unit_area') {
        const val = num(inputs, 'value', { min: 0, label: 'Area Value' });
        const from = str(inputs, 'fromUnit', String(params.fromUnit || 'sqft'));
        const to = str(inputs, 'toUnit', String(params.toUnit || 'sqm'));
        const res = convertUnit(val, from, to, AREA_UNITS);
        return {
          primary: { label: `Converted Area (${to})`, value: res, formatted: `${fmtNum(res, ctx)} ${to}` },
          secondary: [
            { label: 'Square Feet', value: convertUnit(val, from, 'sqft', AREA_UNITS), formatted: `${fmtNum(convertUnit(val, from, 'sqft', AREA_UNITS), ctx)} ft²` },
            { label: 'Square Meters', value: convertUnit(val, from, 'sqm', AREA_UNITS), formatted: `${fmtNum(convertUnit(val, from, 'sqm', AREA_UNITS), ctx)} m²` },
            { label: 'Acres', value: convertUnit(val, from, 'acre', AREA_UNITS), formatted: `${fmtNum(convertUnit(val, from, 'acre', AREA_UNITS), { ...ctx, precision: 4 })} acres` },
          ],
          steps: [`Converted ${val} ${from} to ${fmtNum(res, ctx)} ${to}`],
        };
      }
      const l = num(inputs, 'length', { min: 0, label: 'Length' });
      const w = num(inputs, 'width', { min: 0, label: 'Width' });
      const h = inputs.height !== undefined ? num(inputs, 'height', { min: 0, defaultVal: 1, label: 'Height / Depth' }) : 1;
      if (mode === 'volume' || mode === 'cubic_feet') {
        const vol = l * w * h;
        return {
          primary: { label: mode === 'cubic_feet' ? 'Cubic Feet' : 'Total Volume', value: vol, formatted: `${fmtNum(vol, ctx)} ${mode === 'cubic_feet' ? 'ft³' : 'cubic units'}` },
          secondary: [{ label: 'Base Area', value: l * w, formatted: fmtNum(l * w, ctx) }],
          steps: [`Volume = ${l} × ${w} × ${h} = ${fmtNum(vol, ctx)}`],
        };
      }
      if (mode === 'wall_area') {
        const openings = inputs.openingsArea ? num(inputs, 'openingsArea', { min: 0, defaultVal: 0, label: 'Doors/Windows Area' }) : 0;
        const net = Math.max(0, l * w - openings);
        return {
          primary: { label: 'Net Wall Area', value: net, formatted: `${fmtNum(net, ctx)} sq units` },
          secondary: [{ label: 'Gross Area', value: l * w, formatted: `${fmtNum(l * w, ctx)} sq units` }],
          steps: [`(${l} × ${w}) - ${openings} = ${fmtNum(net, ctx)}`],
        };
      }
      if (mode === 'roof') {
        const pitchDeg = num(inputs, 'pitchDegrees', { min: 0, max: 75, defaultVal: 22, label: 'Roof Pitch (Degrees)' });
        const factor = 1 / Math.cos((pitchDeg * Math.PI) / 180);
        const roofArea = l * w * factor;
        return {
          primary: { label: 'Sloped Roof Area', value: roofArea, formatted: `${fmtNum(roofArea, ctx)} sq units` },
          secondary: [
            { label: 'Flat Footprint Area', value: l * w, formatted: `${fmtNum(l * w, ctx)} sq units` },
            { label: 'Pitch Multiplier', value: factor, formatted: `${fmtNum(factor, { ...ctx, precision: 4 })}×` },
          ],
          steps: [`Sloped Area = (${l} × ${w}) ÷ cos(${pitchDeg}°) = ${fmtNum(roofArea, ctx)}`],
        };
      }
      const area = l * w;
      return {
        primary: { label: 'Total Area', value: area, formatted: `${fmtNum(area, ctx)} sq units` },
        secondary: [{ label: 'Perimeter', value: 2 * (l + w), formatted: fmtNum(2 * (l + w), ctx) }],
        steps: [`Area = ${l} × ${w} = ${fmtNum(area, ctx)}`],
      };
    }

    case 'con_stair_deck_fence': {
      const mode = String(params.mode || 'staircase');
      if (mode === 'staircase' || mode === 'stringer') {
        const totalRiseCm = num(inputs, 'totalRiseCm', { min: 30, max: 1000, label: 'Total Rise (Floor-to-Floor cm)' });
        const targetRiserCm = num(inputs, 'targetRiserCm', { min: 12, max: 23, defaultVal: 17.5, label: 'Ideal Riser Height (cm)' });
        const treadDepthCm = num(inputs, 'treadDepthCm', { min: 20, max: 40, defaultVal: 27, label: 'Tread Run / Going (cm)' });
        const stepsCount = Math.max(2, Math.round(totalRiseCm / targetRiserCm));
        const actualRiser = totalRiseCm / stepsCount;
        const treads = stepsCount - 1;
        const totalRunCm = treads * treadDepthCm;
        const stringerLenCm = Math.sqrt(totalRiseCm * totalRiseCm + totalRunCm * totalRunCm);
        return {
          primary:
            mode === 'stringer'
              ? { label: 'Stair Stringer Length', value: stringerLenCm, formatted: `${fmtNum(stringerLenCm / 100, ctx)} m (${fmtNum(stringerLenCm, ctx)} cm)` }
              : { label: 'Number of Risers (Steps)', value: stepsCount, formatted: `${stepsCount} steps` },
          secondary: [
            { label: 'Actual Riser Height', value: actualRiser, formatted: `${fmtNum(actualRiser, ctx)} cm` },
            { label: 'Total Horizontal Run', value: totalRunCm, formatted: `${fmtNum(totalRunCm / 100, ctx)} m` },
            { label: 'Stringer Diagonal Length', value: stringerLenCm / 100, formatted: `${fmtNum(stringerLenCm / 100, ctx)} m` },
          ],
          steps: [`Steps = round(${totalRiseCm} ÷ ${targetRiserCm}) = ${stepsCount}`, `Stringer = √(${totalRiseCm}² + ${totalRunCm}²) = ${fmtNum(stringerLenCm, ctx)} cm`],
        };
      }
      if (mode === 'fence') {
        const fenceLenM = num(inputs, 'fenceLengthM', { min: 1, label: 'Total Fence Length (m)' });
        const postSpacingM = num(inputs, 'postSpacingM', { min: 1, max: 5, defaultVal: 2.4, label: 'Post Spacing (m)' });
        const picketWidthCm = num(inputs, 'picketWidthCm', { min: 4, max: 30, defaultVal: 10, label: 'Picket / Board Width (cm)' });
        const railsPerBay = num(inputs, 'railsPerBay', { min: 1, max: 5, defaultVal: 2, label: 'Horizontal Rails per Section' });
        const bays = Math.ceil(fenceLenM / postSpacingM);
        const posts = bays + 1;
        const pickets = Math.ceil((fenceLenM * 100) / picketWidthCm);
        const rails = bays * railsPerBay;
        return {
          primary: { label: 'Fence Posts Required', value: posts, formatted: `${posts} posts` },
          secondary: [
            { label: 'Fence Pickets / Boards', value: pickets, formatted: `${pickets} boards` },
            { label: 'Horizontal Rails', value: rails, formatted: `${rails} rails` },
          ],
          steps: [`${fenceLenM}m ÷ ${postSpacingM}m spacing = ${bays} bays ⇒ ${posts} posts and ${pickets} pickets`],
        };
      }
      if (mode === 'drywall') {
        const areaSqm = num(inputs, 'wallAreaSqm', { min: 1, label: 'Total Wall & Ceiling Area (m²)' });
        const sheetAreaSqm = num(inputs, 'sheetAreaSqm', { min: 1, defaultVal: 2.88, label: 'Sheet Area (m², 1.2×2.4m = 2.88)' });
        const wastage = num(inputs, 'wastage', { min: 0, max: 30, defaultVal: 10, label: 'Wastage (%)' });
        const sheets = Math.ceil((areaSqm * (1 + wastage / 100)) / sheetAreaSqm);
        return {
          primary: { label: 'Drywall Sheets Needed', value: sheets, formatted: `${sheets} sheets` },
          secondary: [{ label: 'Est. Joint Screws', value: sheets * 32, formatted: `${sheets * 32} screws` }],
          steps: [`(${areaSqm} m² × ${1 + wastage / 100}) ÷ ${sheetAreaSqm} m²/sheet = ${sheets} sheets`],
        };
      }
      if (mode === 'insulation') {
        const areaSqm = num(inputs, 'areaSqm', { min: 1, label: 'Coverage Area (m²)' });
        const packCoverage = num(inputs, 'packCoverageSqm', { min: 0.5, defaultVal: 6.5, label: 'Coverage per Roll / Pack (m²)' });
        const packs = Math.ceil((areaSqm * 1.05) / packCoverage);
        return {
          primary: { label: 'Insulation Packs / Rolls', value: packs, formatted: `${packs} packs` },
          secondary: [{ label: 'Area + 5% Buffer', value: areaSqm * 1.05, formatted: `${fmtNum(areaSqm * 1.05, ctx)} m²` }],
          steps: [`(${areaSqm} × 1.05) ÷ ${packCoverage} = ${packs} packs`],
        };
      }
      if (mode === 'renovation') {
        const areaSqm = num(inputs, 'areaSqm', { min: 1, label: 'Renovation Area (m²)' });
        const rateSqm = num(inputs, 'costPerSqm', { min: 1, label: 'Estimated Cost per m²' });
        const contingency = num(inputs, 'contingency', { min: 0, max: 40, defaultVal: 15, label: 'Contingency Buffer (%)' });
        const base = areaSqm * rateSqm;
        const total = base * (1 + contingency / 100);
        return {
          primary: { label: 'Total Estimated Budget', value: total, formatted: fmtCur(total, ctx) },
          secondary: [
            { label: 'Base Estimate', value: base, formatted: fmtCur(base, ctx) },
            { label: `Contingency (${contingency}%)`, value: total - base, formatted: fmtCur(total - base, ctx) },
          ],
          steps: [`(${areaSqm} m² × ${fmtCur(rateSqm, ctx)}) + ${contingency}% contingency = ${fmtCur(total, ctx)}`],
        };
      }
      // Decking / Window / Door / Solar Savings
      if (mode === 'solar_savings') {
        const monthlyBill = num(inputs, 'monthlyBill', { min: 1, label: 'Current Monthly Electricity Bill' });
        const offsetPct = num(inputs, 'offsetPercent', { min: 10, max: 100, defaultVal: 80, label: 'Solar Bill Offset (%)' }) / 100;
        const systemCost = num(inputs, 'systemCost', { min: 100, label: 'Net Solar Installation Cost' });
        const annualSavings = monthlyBill * 12 * offsetPct;
        const paybackYears = systemCost / annualSavings;
        return {
          primary: { label: 'Estimated Payback Period', value: paybackYears, formatted: `${fmtNum(paybackYears, ctx)} years` },
          secondary: [
            { label: 'Annual Electricity Savings', value: annualSavings, formatted: fmtCur(annualSavings, ctx) },
            { label: '25-Year Gross Savings', value: annualSavings * 25 - systemCost, formatted: fmtCur(annualSavings * 25 - systemCost, ctx) },
          ],
          steps: [`Annual Savings = ${fmtCur(annualSavings, ctx)}/yr`, `Payback = ${fmtCur(systemCost, ctx)} ÷ ${fmtCur(annualSavings, ctx)} = ${fmtNum(paybackYears, ctx)} years`],
        };
      }
      // Decking or Window/Door
      const len = num(inputs, 'length', { min: 0.1, label: 'Length / Width' });
      const wid = num(inputs, 'width', { min: 0.1, label: 'Width / Height' });
      const qty = inputs.count !== undefined ? num(inputs, 'count', { min: 1, defaultVal: 1, label: 'Count' }) : 1;
      const area = len * wid * qty;
      const unitCost = inputs.unitCost !== undefined ? num(inputs, 'unitCost', { min: 0, defaultVal: 0, label: 'Cost per Unit / Sq Unit' }) : 0;
      return {
        primary: {
          label: unitCost > 0 ? 'Estimated Total Cost' : 'Total Area',
          value: unitCost > 0 ? area * unitCost : area,
          formatted: unitCost > 0 ? fmtCur(area * unitCost, ctx) : `${fmtNum(area, ctx)} sq units`,
        },
        secondary: [{ label: 'Total Area', value: area, formatted: `${fmtNum(area, ctx)} sq units` }],
        steps: [`Area = ${len} × ${wid} × ${qty} = ${fmtNum(area, ctx)}`],
      };
    }

    default:
      throw new CalculationError(`Unknown construction engine: ${engineId}`);
  }
}
