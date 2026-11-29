export interface UnitFactor {
  code: string;
  label: string;
  toBase: number; // multiply by toBase to get base unit (e.g., meters, sq meters, cubic meters, kg, bytes, bps)
}

export const LENGTH_UNITS: Record<string, UnitFactor> = {
  mm: { code: 'mm', label: 'Millimeters (mm)', toBase: 0.001 },
  cm: { code: 'cm', label: 'Centimeters (cm)', toBase: 0.01 },
  m: { code: 'm', label: 'Meters (m)', toBase: 1 },
  km: { code: 'km', label: 'Kilometers (km)', toBase: 1000 },
  in: { code: 'in', label: 'Inches (in)', toBase: 0.0254 },
  ft: { code: 'ft', label: 'Feet (ft)', toBase: 0.3048 },
  yd: { code: 'yd', label: 'Yards (yd)', toBase: 0.9144 },
  mi: { code: 'mi', label: 'Miles (mi)', toBase: 1609.344 },
};

export const AREA_UNITS: Record<string, UnitFactor> = {
  sqm: { code: 'sqm', label: 'Square Meters (m²)', toBase: 1 },
  sqft: { code: 'sqft', label: 'Square Feet (ft²)', toBase: 0.09290304 },
  sqyd: { code: 'sqyd', label: 'Square Yards (yd²)', toBase: 0.83612736 },
  acre: { code: 'acre', label: 'Acres', toBase: 4046.8564224 },
  hectare: { code: 'hectare', label: 'Hectares (ha)', toBase: 10000 },
  sqkm: { code: 'sqkm', label: 'Square Kilometers (km²)', toBase: 1_000_000 },
  sqmi: { code: 'sqmi', label: 'Square Miles (mi²)', toBase: 2_589_988.110336 },
  cent: { code: 'cent', label: 'Cents (South India, 1/100 acre)', toBase: 40.468564224 },
  guntha: { code: 'guntha', label: 'Guntha (1,089 sq ft)', toBase: 101.17141056 },
  marla: { code: 'marla', label: 'Marla (272.25 sq ft)', toBase: 25.29285264 },
  kanal: { code: 'kanal', label: 'Kanal (5,445 sq ft)', toBase: 505.8570528 },
  bigha_up: { code: 'bigha_up', label: 'Pucca Bigha (UP/Bihar/RJ ~27,225 sq ft)', toBase: 2529.285264 },
  bigha_wb: { code: 'bigha_wb', label: 'Bigha (West Bengal/Assam ~14,400 sq ft)', toBase: 1337.803776 },
  bigha_guj: { code: 'bigha_guj', label: 'Bigha (Gujarat ~17,424 sq ft)', toBase: 1618.74256896 },
};

export const VOLUME_UNITS: Record<string, UnitFactor> = {
  ml: { code: 'ml', label: 'Milliliters (mL)', toBase: 0.000001 },
  l: { code: 'l', label: 'Liters (L)', toBase: 0.001 },
  cum: { code: 'cum', label: 'Cubic Meters (m³)', toBase: 1 },
  cuft: { code: 'cuft', label: 'Cubic Feet (ft³)', toBase: 0.028316846592 },
  cuyd: { code: 'cuyd', label: 'Cubic Yards (yd³)', toBase: 0.764554857984 },
  gal_us: { code: 'gal_us', label: 'US Gallons', toBase: 0.003785411784 },
  gal_uk: { code: 'gal_uk', label: 'Imperial Gallons', toBase: 0.00454609 },
};

export const WEIGHT_UNITS: Record<string, UnitFactor> = {
  mg: { code: 'mg', label: 'Milligrams (mg)', toBase: 0.000001 },
  g: { code: 'g', label: 'Grams (g)', toBase: 0.001 },
  kg: { code: 'kg', label: 'Kilograms (kg)', toBase: 1 },
  tonne: { code: 'tonne', label: 'Metric Tonnes (t)', toBase: 1000 },
  oz: { code: 'oz', label: 'Ounces (oz)', toBase: 0.028349523125 },
  lb: { code: 'lb', label: 'Pounds (lb)', toBase: 0.45359237 },
  ton_us: { code: 'ton_us', label: 'US Short Tons', toBase: 907.18474 },
};

export const DATA_UNITS: Record<string, UnitFactor> = {
  B: { code: 'B', label: 'Bytes (B)', toBase: 1 },
  KB: { code: 'KB', label: 'Kilobytes (KB, 10³)', toBase: 1000 },
  MB: { code: 'MB', label: 'Megabytes (MB, 10⁶)', toBase: 1_000_000 },
  GB: { code: 'GB', label: 'Gigabytes (GB, 10⁹)', toBase: 1_000_000_000 },
  TB: { code: 'TB', label: 'Terabytes (TB, 10¹²)', toBase: 1_000_000_000_000 },
  PB: { code: 'PB', label: 'Petabytes (PB, 10¹⁵)', toBase: 1_000_000_000_000_000 },
  KiB: { code: 'KiB', label: 'Kibibytes (KiB, 2¹⁰)', toBase: 1024 },
  MiB: { code: 'MiB', label: 'Mebibytes (MiB, 2²⁰)', toBase: 1_048_576 },
  GiB: { code: 'GiB', label: 'Gibibytes (GiB, 2³⁰)', toBase: 1_073_741_824 },
  TiB: { code: 'TiB', label: 'Tebibytes (TiB, 2⁴⁰)', toBase: 1_099_511_627_776 },
};

export const SPEED_UNITS: Record<string, UnitFactor> = {
  mps: { code: 'mps', label: 'Meters/sec (m/s)', toBase: 1 },
  kmh: { code: 'kmh', label: 'Kilometers/hour (km/h)', toBase: 1 / 3.6 },
  mph: { code: 'mph', label: 'Miles/hour (mph)', toBase: 0.44704 },
  knot: { code: 'knot', label: 'Knots (kn)', toBase: 0.514444 },
};

export const BANDWIDTH_UNITS: Record<string, UnitFactor> = {
  bps: { code: 'bps', label: 'bps', toBase: 1 },
  kbps: { code: 'kbps', label: 'Kbps', toBase: 1000 },
  mbps: { code: 'mbps', label: 'Mbps', toBase: 1_000_000 },
  gbps: { code: 'gbps', label: 'Gbps', toBase: 1_000_000_000 },
  MBps: { code: 'MBps', label: 'MB/s', toBase: 8_000_000 },
};

export function convertUnit(
  value: number,
  fromUnit: string,
  toUnit: string,
  table: Record<string, UnitFactor>
): number {
  const from = table[fromUnit];
  const to = table[toUnit];
  if (!from || !to) return NaN;
  const inBase = value * from.toBase;
  return inBase / to.toBase;
}
