import {
  addHours,
  addMonths,
  addYears,
  differenceInCalendarDays,
  differenceInMonths,
  differenceInYears,
  eachDayOfInterval,
  format,
  getDaysInMonth,
  getUnixTime,
  isLeapYear,
  isValid,
  isWeekend,
  parseISO,
} from 'date-fns';
import { AREA_UNITS, BANDWIDTH_UNITS, DATA_UNITS, convertUnit } from '@/lib/config/units';
import type { CalculationContext, CalculationOutput } from '@/lib/types/calculator';
import { CalculationError, fmtCur, fmtNum, num, parseNumberList, str } from './helpers';

/** Safe recursive-descent math expression evaluator (supports +,-,*,/,^,(),sin,cos,tan,sqrt,log,ln,abs,pi,e). No eval(). */
function evaluateMathExpression(expr: string): number {
  const cleaned = expr.replace(/\s+/g, '').replace(/π/g, 'pi');
  if (!cleaned) throw new CalculationError('Enter a mathematical expression.');
  let pos = 0;

  const peek = () => cleaned[pos] || '';
  const consume = () => cleaned[pos++] || '';

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (op === '/') {
        if (right === 0) throw new CalculationError('Division by zero in expression.');
        val /= right;
      } else {
        val *= right;
      }
    }
    return val;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new CalculationError('Mismatched parentheses in expression.');
      return val;
    }
    // Identifier (function or constant)
    if (/[a-zA-Z]/.test(peek())) {
      let ident = '';
      while (/[a-zA-Z0-9_]/.test(peek())) ident += consume();
      const lower = ident.toLowerCase();
      if (lower === 'pi') return Math.PI;
      if (lower === 'e') return Math.E;
      if (peek() !== '(') throw new CalculationError(`Unknown identifier "${ident}" in expression.`);
      consume(); // '('
      const arg = parseExpression();
      if (consume() !== ')') throw new CalculationError(`Missing closing ")" for ${ident}().`);
      switch (lower) {
        case 'sin': return Math.sin(arg);
        case 'cos': return Math.cos(arg);
        case 'tan': return Math.tan(arg);
        case 'sqrt':
          if (arg < 0) throw new CalculationError('Square root of negative number is not real.');
          return Math.sqrt(arg);
        case 'log':
          if (arg <= 0) throw new CalculationError('Logarithm argument must be > 0.');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new CalculationError('Natural log argument must be > 0.');
          return Math.log(arg);
        case 'abs': return Math.abs(arg);
        default: throw new CalculationError(`Unsupported function "${ident}()".`);
      }
    }
    // Number
    let numStr = '';
    while (/[0-9.]/.test(peek())) numStr += consume();
    if (!numStr) throw new CalculationError(`Unexpected token "${peek()}" at position ${pos + 1}.`);
    const n = Number(numStr);
    if (!Number.isFinite(n)) throw new CalculationError(`Invalid number "${numStr}".`);
    return n;
  }

  const result = parseExpression();
  if (pos < cleaned.length) {
    throw new CalculationError(`Unexpected trailing character "${cleaned[pos]}" in expression.`);
  }
  return result;
}

function ipToInt(ip: string): number {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) throw new CalculationError('Enter a valid IPv4 address (e.g. 192.168.1.10).');
  let res = 0;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) throw new CalculationError(`Invalid octet "${p}".`);
    const n = Number(p);
    if (n < 0 || n > 255) throw new CalculationError(`IPv4 octet ${n} must be between 0 and 255.`);
    res = (res << 8) | n;
  }
  return res >>> 0;
}

function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const prob = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - prob : prob;
}

export function runTechMathDtAgriEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  ctx: CalculationContext,
  params: Record<string, unknown> = {}
): CalculationOutput {
  switch (engineId) {
    // ================= TECHNOLOGY =================
    case 'tech_transfer_time': {
      const sizeVal = num(inputs, 'fileSize', { min: 0.0001, label: 'File / Data Size' });
      const sizeUnit = str(inputs, 'sizeUnit', 'GB');
      const speedVal = num(inputs, 'speed', { min: 0.001, label: 'Connection Speed' });
      const speedUnit = str(inputs, 'speedUnit', 'mbps');

      const bytes = convertUnit(sizeVal, sizeUnit, 'B', DATA_UNITS);
      const bits = bytes * 8;
      const bps = convertUnit(speedVal, speedUnit, 'bps', BANDWIDTH_UNITS);
      const seconds = bits / bps;
      const mins = seconds / 60;
      const hrs = seconds / 3600;
      return {
        primary: {
          label: 'Estimated Transfer Time',
          value: seconds,
          formatted: hrs >= 1 ? `${Math.floor(hrs)}h ${Math.floor((seconds % 3600) / 60)}m ${Math.round(seconds % 60)}s` : mins >= 1 ? `${Math.floor(mins)}m ${Math.round(seconds % 60)}s` : `${fmtNum(seconds, ctx)} sec`,
        },
        secondary: [
          { label: 'Total Seconds', value: seconds, formatted: `${fmtNum(seconds, ctx)} s` },
          { label: 'Total Minutes', value: mins, formatted: `${fmtNum(mins, ctx)} min` },
          { label: 'Effective Throughput', value: bps / 8_000_000, formatted: `${fmtNum(bps / 8_000_000, ctx)} MB/s` },
        ],
        steps: [`${sizeVal} ${sizeUnit} = ${bits.toExponential(3)} bits ÷ ${bps.toExponential(3)} bps = ${fmtNum(seconds, ctx)} seconds`],
      };
    }

    case 'tech_storage_convert': {
      const val = num(inputs, 'value', { min: 0, label: 'Storage / Bandwidth Value' });
      const from = str(inputs, 'fromUnit', String(params.fromUnit || 'MB'));
      const to = str(inputs, 'toUnit', String(params.toUnit || 'GB'));
      const isBw = Boolean(params.isBandwidth);
      const table = isBw ? BANDWIDTH_UNITS : DATA_UNITS;
      const res = convertUnit(val, from, to, table);
      return {
        primary: { label: `Converted (${to})`, value: res, formatted: `${fmtNum(res, { ...ctx, precision: Math.max(ctx.precision, 4) })} ${to}` },
        secondary: isBw
          ? [
              { label: 'Mbps', value: convertUnit(val, from, 'mbps', table), formatted: `${fmtNum(convertUnit(val, from, 'mbps', table), ctx)} Mbps` },
              { label: 'MB/s', value: convertUnit(val, from, 'MBps', table), formatted: `${fmtNum(convertUnit(val, from, 'MBps', table), ctx)} MB/s` },
            ]
          : [
              { label: 'Megabytes (MB)', value: convertUnit(val, from, 'MB', table), formatted: `${fmtNum(convertUnit(val, from, 'MB', table), ctx)} MB` },
              { label: 'Gigabytes (GB)', value: convertUnit(val, from, 'GB', table), formatted: `${fmtNum(convertUnit(val, from, 'GB', table), ctx)} GB` },
              { label: 'Gibibytes (GiB)', value: convertUnit(val, from, 'GiB', table), formatted: `${fmtNum(convertUnit(val, from, 'GiB', table), ctx)} GiB` },
            ],
        steps: [`${val} ${from} = ${fmtNum(res, { ...ctx, precision: 6 })} ${to}`],
      };
    }

    case 'tech_base_convert': {
      const mode = String(params.mode || 'bin_to_dec');
      if (mode === 'binary_math') {
        const b1 = str(inputs, 'binA', '1010');
        const b2 = str(inputs, 'binB', '0110');
        const op = str(inputs, 'op', '+');
        if (!/^[01]+$/.test(b1) || !/^[01]+$/.test(b2)) throw new CalculationError('Enter valid binary digits (0 and 1 only).');
        const n1 = parseInt(b1, 2);
        const n2 = parseInt(b2, 2);
        let res = 0;
        if (op === '+') res = n1 + n2;
        else if (op === '-') res = n1 - n2;
        else if (op === '*') res = n1 * n2;
        else if (op === '&') res = n1 & n2;
        else if (op === '|') res = n1 | n2;
        else res = n1 ^ n2;
        const binOut = (res < 0 ? '-' : '') + Math.abs(res).toString(2);
        return {
          primary: { label: 'Binary Result', value: binOut, formatted: binOut },
          secondary: [
            { label: 'Decimal Result', value: res, formatted: String(res) },
            { label: 'Hexadecimal', value: res.toString(16).toUpperCase(), formatted: `0x${res.toString(16).toUpperCase()}` },
          ],
          steps: [`${b1} (${n1}) ${op} ${b2} (${n2}) = ${binOut} (${res})`],
        };
      }
      const raw = str(inputs, 'value', '42');
      let dec = 0;
      if (mode === 'bin_to_dec') {
        if (!/^[01]+$/.test(raw)) throw new CalculationError('Enter a valid binary string (0s and 1s).');
        dec = parseInt(raw, 2);
      } else if (mode === 'hex_convert') {
        const clean = raw.replace(/^0x/i, '');
        if (!/^[0-9a-fA-F]+$/.test(clean)) throw new CalculationError('Enter a valid hexadecimal value (0–9, A–F).');
        dec = parseInt(clean, 16);
      } else {
        const n = Number(raw);
        if (!Number.isInteger(n) || n < 0) throw new CalculationError('Enter a non-negative integer.');
        dec = n;
      }
      const bin = dec.toString(2);
      const hex = dec.toString(16).toUpperCase();
      return {
        primary:
          mode === 'dec_to_bin'
            ? { label: 'Binary Value', value: bin, formatted: bin }
            : { label: 'Decimal Value', value: dec, formatted: String(dec) },
        secondary: [
          { label: 'Binary (Base 2)', value: bin, formatted: bin },
          { label: 'Decimal (Base 10)', value: dec, formatted: String(dec) },
          { label: 'Hexadecimal (Base 16)', value: hex, formatted: `0x${hex}` },
          { label: 'Octal (Base 8)', value: dec.toString(8), formatted: `0o${dec.toString(8)}` },
        ],
        steps: [`Decimal ${dec} = Binary ${bin} = Hex 0x${hex}`],
      };
    }

    case 'tech_subnet_cidr': {
      const mode = String(params.mode || 'ipv4');
      if (mode === 'ipv6') {
        const prefix = Math.round(num(inputs, 'prefix', { min: 1, max: 128, defaultVal: 64, label: 'IPv6 Prefix Length (/)' }));
        const hostBits = 128 - prefix;
        const subnetsFrom48 = prefix >= 48 ? Math.pow(2, prefix - 48) : 0;
        return {
          primary: { label: `IPv6 /${prefix} Host Bits`, value: hostBits, formatted: `${hostBits} host bits (2^${hostBits} addresses)` },
          secondary: [
            { label: '/64 Subnets in /48 Block', value: subnetsFrom48, formatted: prefix >= 48 ? subnetsFrom48.toLocaleString() : 'Larger than /48' },
          ],
          steps: [`128 total IPv6 bits - /${prefix} network prefix = ${hostBits} interface/host bits`],
        };
      }
      const ipStr = str(inputs, 'ipAddress', '192.168.1.10');
      const cidr = Math.round(num(inputs, 'cidr', { min: 0, max: 32, defaultVal: 24, label: 'CIDR Prefix (/)' }));
      const ipInt = ipToInt(ipStr);
      const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
      const network = (ipInt & mask) >>> 0;
      const broadcast = (network | (~mask >>> 0)) >>> 0;
      const totalAddrs = Math.pow(2, 32 - cidr);
      const usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : totalAddrs - 2;
      const firstHost = cidr >= 31 ? network : (network + 1) >>> 0;
      const lastHost = cidr >= 31 ? broadcast : (broadcast - 1) >>> 0;
      return {
        primary: { label: 'Network Address (CIDR)', value: `${intToIp(network)}/${cidr}`, formatted: `${intToIp(network)}/${cidr}` },
        secondary: [
          { label: 'Subnet Mask', value: intToIp(mask), formatted: intToIp(mask) },
          { label: 'Usable Host Range', value: `${intToIp(firstHost)} – ${intToIp(lastHost)}`, formatted: `${intToIp(firstHost)} – ${intToIp(lastHost)}` },
          { label: 'Broadcast Address', value: intToIp(broadcast), formatted: intToIp(broadcast) },
          { label: 'Usable Hosts', value: usableHosts, formatted: usableHosts.toLocaleString() },
        ],
        steps: [
          `IP ${ipStr} AND Mask ${intToIp(mask)} = Network ${intToIp(network)}`,
          `Total Addresses = 2^(32 - ${cidr}) = ${totalAddrs.toLocaleString()} (${usableHosts.toLocaleString()} usable)`,
        ],
      };
    }

    case 'tech_display_media': {
      const mode = String(params.mode || 'ppi');
      if (mode === 'ppi' || mode === 'resolution') {
        const wPx = num(inputs, 'widthPx', { min: 1, defaultVal: 1920, label: 'Width (Pixels)' });
        const hPx = num(inputs, 'heightPx', { min: 1, defaultVal: 1080, label: 'Height (Pixels)' });
        const diagIn = num(inputs, 'diagonalInches', { min: 0.5, defaultVal: 24, label: 'Screen Diagonal (Inches)' });
        const diagPx = Math.sqrt(wPx * wPx + hPx * hPx);
        const ppi = diagPx / diagIn;
        const g = (function calcGcd(a: number, b: number): number { return b === 0 ? a : calcGcd(b, a % b); })(Math.round(wPx), Math.round(hPx));
        return {
          primary: { label: 'Pixel Density (PPI / DPI)', value: ppi, formatted: `${fmtNum(ppi, ctx)} PPI` },
          secondary: [
            { label: 'Total Megapixels', value: (wPx * hPx) / 1_000_000, formatted: `${fmtNum((wPx * hPx) / 1_000_000, ctx)} MP` },
            { label: 'Aspect Ratio', value: `${wPx / g}:${hPx / g}`, formatted: `${wPx / g} : ${hPx / g}` },
            { label: 'Dot Pitch', value: 25.4 / ppi, formatted: `${fmtNum(25.4 / ppi, { ...ctx, precision: 4 })} mm` },
          ],
          steps: [`Diagonal Pixels = √(${wPx}² + ${hPx}²) = ${fmtNum(diagPx, ctx)} px ÷ ${diagIn}" = ${fmtNum(ppi, ctx)} PPI`],
        };
      }
      if (mode === 'aspect_ratio') {
        const w1 = num(inputs, 'width', { min: 1, label: 'Original Width' });
        const h1 = num(inputs, 'height', { min: 1, label: 'Original Height' });
        const newW = inputs.targetWidth !== undefined ? num(inputs, 'targetWidth', { min: 1, label: 'Target Width' }) : w1;
        const newH = (newW * h1) / w1;
        return {
          primary: { label: 'Scaled Height', value: newH, formatted: `${fmtNum(newW, ctx)} × ${fmtNum(newH, ctx)}` },
          secondary: [{ label: 'Decimal Ratio (W/H)', value: w1 / h1, formatted: fmtNum(w1 / h1, ctx) }],
          steps: [`New Height = (${newW} × ${h1}) ÷ ${w1} = ${fmtNum(newH, ctx)}`],
        };
      }
      if (mode === 'image_size') {
        const w = num(inputs, 'widthPx', { min: 1, defaultVal: 4000, label: 'Width (px)' });
        const h = num(inputs, 'heightPx', { min: 1, defaultVal: 3000, label: 'Height (px)' });
        const bpp = num(inputs, 'bitDepth', { min: 1, max: 64, defaultVal: 24, label: 'Color Bit Depth (bits/pixel)' });
        const mb = (w * h * bpp) / 8 / 1_000_000;
        return {
          primary: { label: 'Uncompressed Image Size', value: mb, formatted: `${fmtNum(mb, ctx)} MB` },
          secondary: [{ label: 'Megapixels', value: (w * h) / 1_000_000, formatted: `${fmtNum((w * h) / 1_000_000, ctx)} MP` }],
          steps: [`(${w} × ${h} × ${bpp} bits) ÷ 8 ÷ 10⁶ = ${fmtNum(mb, ctx)} MB`],
        };
      }
      // Video / Audio / Bitrate / FPS
      const bitrateMbps = num(inputs, 'bitrateMbps', { min: 0.01, defaultVal: Number(params.defaultBitrate || 8), label: 'Total Bitrate (Mbps)' });
      const durationSec = num(inputs, 'durationSeconds', { min: 1, defaultVal: 600, label: 'Duration (Seconds)' });
      const sizeMb = (bitrateMbps * durationSec) / 8;
      return {
        primary: { label: 'Estimated File Size', value: sizeMb, formatted: sizeMb >= 1000 ? `${fmtNum(sizeMb / 1000, ctx)} GB` : `${fmtNum(sizeMb, ctx)} MB` },
        secondary: [
          { label: 'Size in MB', value: sizeMb, formatted: `${fmtNum(sizeMb, ctx)} MB` },
          { label: 'Bitrate (Kbps)', value: bitrateMbps * 1000, formatted: `${fmtNum(bitrateMbps * 1000, ctx)} Kbps` },
        ],
        steps: [`(${bitrateMbps} Mbps × ${durationSec} sec) ÷ 8 = ${fmtNum(sizeMb, ctx)} MB`],
      };
    }

    case 'tech_infra': {
      const mode = String(params.mode || 'cloud_cost');
      if (mode === 'psu') {
        const cpuW = num(inputs, 'cpuWatts', { min: 10, defaultVal: 125, label: 'CPU TDP (Watts)' });
        const gpuW = num(inputs, 'gpuWatts', { min: 0, defaultVal: 250, label: 'GPU TDP (Watts)' });
        const otherW = num(inputs, 'otherWatts', { min: 20, defaultVal: 80, label: 'RAM, Drives & Fans (Watts)' });
        const load = cpuW + gpuW + otherW;
        const recommended = Math.ceil((load * 1.35) / 50) * 50;
        return {
          primary: { label: 'Recommended PSU Wattage', value: recommended, formatted: `${recommended} W` },
          secondary: [
            { label: 'Estimated Peak Draw', value: load, formatted: `${load} W` },
            { label: 'Headroom Factor', value: '35%', formatted: '1.35× efficiency buffer' },
          ],
          steps: [`Peak Draw = ${load} W; with 35% transient headroom ⇒ ${recommended} W PSU`],
        };
      }
      if (mode === 'latency') {
        const distKm = num(inputs, 'distanceKm', { min: 1, defaultVal: 1000, label: 'Fiber Route Distance (km)' });
        const overheadMs = num(inputs, 'routingOverheadMs', { min: 0, defaultVal: 10, label: 'Router Processing Overhead (ms)' });
        // Light in optical fiber ≈ 200,000 km/s = 200 km/ms; round trip = 2 * dist / 200 = dist / 100
        const rttMs = distKm / 100 + overheadMs;
        return {
          primary: { label: 'Estimated Round-Trip Latency (RTT)', value: rttMs, formatted: `${fmtNum(rttMs, ctx)} ms` },
          secondary: [{ label: 'One-Way Fiber Propagation', value: distKm / 200, formatted: `${fmtNum(distKm / 200, ctx)} ms` }],
          steps: [`Fiber RTT (at ~200,000 km/s) = ${fmtNum(distKm / 100, ctx)} ms + ${overheadMs} ms routing = ${fmtNum(rttMs, ctx)} ms`],
        };
      }
      if (mode === 'complexity') {
        const n = num(inputs, 'n', { min: 1, max: 1e9, defaultVal: 10000, label: 'Input Size (n)' });
        const opsPerSec = num(inputs, 'opsPerSec', { min: 1000, defaultVal: 1e8, label: 'Operations / Second' });
        const bigO = str(inputs, 'bigO', 'nlogn');
        const ops =
          bigO === '1' ? 1 :
          bigO === 'logn' ? Math.log2(n) :
          bigO === 'n' ? n :
          bigO === 'nlogn' ? n * Math.log2(n) :
          n * n;
        const ms = (ops / opsPerSec) * 1000;
        return {
          primary: { label: 'Estimated Operation Count', value: ops, formatted: `${ops.toExponential(2)} ops` },
          secondary: [{ label: 'Est. Runtime', value: ms, formatted: ms >= 1000 ? `${fmtNum(ms / 1000, ctx)} s` : `${fmtNum(ms, { ...ctx, precision: 4 })} ms` }],
          steps: [`For n=${n} with O(${bigO}), operations ≈ ${Math.round(ops).toLocaleString()}`],
        };
      }
      if (mode === 'db_storage') {
        const rowsCount = num(inputs, 'rows', { min: 1, defaultVal: 1000000, label: 'Number of Rows / Records' });
        const bytesPerRow = num(inputs, 'bytesPerRow', { min: 8, defaultVal: 256, label: 'Average Row Size (Bytes)' });
        const indexFactor = num(inputs, 'indexOverhead', { min: 1, max: 5, defaultVal: 1.3, label: 'Index & Overhead Multiplier' });
        const totalGb = (rowsCount * bytesPerRow * indexFactor) / 1_000_000_000;
        return {
          primary: { label: 'Estimated Database Size', value: totalGb, formatted: `${fmtNum(totalGb, ctx)} GB` },
          secondary: [{ label: 'Raw Table Data', value: (rowsCount * bytesPerRow) / 1_000_000_000, formatted: `${fmtNum((rowsCount * bytesPerRow) / 1_000_000_000, ctx)} GB` }],
          steps: [`${rowsCount.toLocaleString()} rows × ${bytesPerRow} B × ${indexFactor}× = ${fmtNum(totalGb, ctx)} GB`],
        };
      }
      // Cloud storage / Server bandwidth / CPU / RAM
      const units = num(inputs, 'units', { min: 0, label: 'Storage (GB) / Bandwidth (TB) / Instances' });
      const unitRate = num(inputs, 'unitCost', { min: 0, defaultVal: 0.023, label: 'Cost per Unit' });
      const requestsCost = inputs.extraCost !== undefined ? num(inputs, 'extraCost', { min: 0, defaultVal: 0, label: 'Requests / Fixed Fee' }) : 0;
      const total = units * unitRate + requestsCost;
      return {
        primary: { label: 'Estimated Monthly Cost / Capacity', value: total, formatted: params.isPercent ? `${fmtNum(total, ctx)}%` : fmtCur(total, ctx) },
        secondary: [{ label: 'Annualized Total', value: total * 12, formatted: fmtCur(total * 12, ctx) }],
        steps: [`(${units} × ${unitRate}) + ${requestsCost} = ${fmtNum(total, ctx)}`],
      };
    }

    // ================= MATHEMATICS & SCIENCE =================
    case 'math_expression': {
      const expr = str(inputs, 'expression', '2 * (3 + 4)^2 - sqrt(16)');
      const val = evaluateMathExpression(expr);
      return {
        primary: { label: 'Result', value: val, formatted: fmtNum(val, { ...ctx, precision: Math.max(ctx.precision, 6) }) },
        secondary: [
          { label: 'Scientific Notation', value: val.toExponential(4), formatted: val.toExponential(4) },
        ],
        steps: [`Evaluated "${expr}" = ${fmtNum(val, { ...ctx, precision: 6 })}`],
      };
    }

    case 'math_equations': {
      const mode = String(params.mode || 'quadratic');
      if (mode === 'linear') {
        const a = num(inputs, 'a', { label: 'Coefficient a (ax + b = c)' });
        const b = num(inputs, 'b', { defaultVal: 0, label: 'Constant b' });
        const c = num(inputs, 'c', { defaultVal: 0, label: 'Right-hand side c' });
        if (a === 0) throw new CalculationError('Coefficient "a" cannot be 0 in a linear equation.');
        const x = (c - b) / a;
        return {
          primary: { label: 'Solution (x)', value: x, formatted: `x = ${fmtNum(x, ctx)}` },
          secondary: [{ label: 'Equation', value: `${a}x + ${b} = ${c}`, formatted: `${a}x + ${b} = ${c}` }],
          steps: [`${a}x = ${c} - ${b} = ${c - b}`, `x = ${c - b} ÷ ${a} = ${fmtNum(x, ctx)}`],
        };
      }
      if (mode === 'polynomial') {
        const a = num(inputs, 'a', { defaultVal: 1, label: 'x³ Coefficient (a)' });
        const b = num(inputs, 'b', { defaultVal: 0, label: 'x² Coefficient (b)' });
        const c = num(inputs, 'c', { defaultVal: 0, label: 'x Coefficient (c)' });
        const d = num(inputs, 'd', { defaultVal: 0, label: 'Constant (d)' });
        const x = num(inputs, 'x', { defaultVal: 2, label: 'Evaluate at x =' });
        const y = a * x * x * x + b * x * x + c * x + d;
        const deriv = 3 * a * x * x + 2 * b * x + c;
        return {
          primary: { label: `P(${x})`, value: y, formatted: fmtNum(y, ctx) },
          secondary: [{ label: `Derivative P'(${x})`, value: deriv, formatted: fmtNum(deriv, ctx) }],
          steps: [`P(${x}) = ${a}(${x})³ + ${b}(${x})² + ${c}(${x}) + ${d} = ${fmtNum(y, ctx)}`],
        };
      }
      // Quadratic ax² + bx + c = 0
      const a = num(inputs, 'a', { label: 'Coefficient a (x²)' });
      const b = num(inputs, 'b', { label: 'Coefficient b (x)' });
      const c = num(inputs, 'c', { label: 'Constant c' });
      if (a === 0) throw new CalculationError('Coefficient "a" cannot be 0 for a quadratic equation.');
      const disc = b * b - 4 * a * c;
      if (disc > 0) {
        const x1 = (-b + Math.sqrt(disc)) / (2 * a);
        const x2 = (-b - Math.sqrt(disc)) / (2 * a);
        return {
          primary: { label: 'Real Roots', value: `${fmtNum(x1, ctx)}, ${fmtNum(x2, ctx)}`, formatted: `x₁ = ${fmtNum(x1, ctx)}, x₂ = ${fmtNum(x2, ctx)}` },
          secondary: [
            { label: 'Discriminant (Δ)', value: disc, formatted: fmtNum(disc, ctx) },
            { label: 'Vertex x = -b/(2a)', value: -b / (2 * a), formatted: fmtNum(-b / (2 * a), ctx) },
          ],
          steps: [`Δ = ${b}² - 4(${a})(${c}) = ${fmtNum(disc, ctx)} > 0 ⇒ 2 distinct real roots`],
        };
      } else if (disc === 0) {
        const x = -b / (2 * a);
        return {
          primary: { label: 'Repeated Real Root', value: x, formatted: `x = ${fmtNum(x, ctx)}` },
          secondary: [{ label: 'Discriminant (Δ)', value: 0, formatted: '0' }],
          steps: [`Δ = 0 ⇒ single repeated root x = -${b} ÷ (2×${a}) = ${fmtNum(x, ctx)}`],
        };
      } else {
        const real = -b / (2 * a);
        const imag = Math.sqrt(-disc) / (2 * a);
        return {
          primary: { label: 'Complex Roots', value: `${fmtNum(real, ctx)} ± ${fmtNum(imag, ctx)}i`, formatted: `${fmtNum(real, ctx)} ± ${fmtNum(imag, ctx)}i` },
          secondary: [{ label: 'Discriminant (Δ)', value: disc, formatted: `${fmtNum(disc, ctx)} (< 0)` }],
          steps: [`Δ = ${fmtNum(disc, ctx)} < 0 ⇒ complex conjugate roots ${fmtNum(real, ctx)} ± ${fmtNum(imag, ctx)}i`],
        };
      }
    }

    case 'math_powers_roots': {
      const mode = String(params.mode || 'exponent');
      if (mode === 'log') {
        const x = num(inputs, 'value', { min: 1e-12, label: 'Number (x)' });
        const base = num(inputs, 'base', { min: 1e-9, defaultVal: 10, label: 'Logarithm Base' });
        if (base === 1) throw new CalculationError('Logarithm base cannot be 1.');
        const res = Math.log(x) / Math.log(base);
        return {
          primary: { label: `log_${base}(${x})`, value: res, formatted: fmtNum(res, { ...ctx, precision: Math.max(ctx.precision, 4) }) },
          secondary: [
            { label: 'Natural Log ln(x)', value: Math.log(x), formatted: fmtNum(Math.log(x), { ...ctx, precision: 4 }) },
            { label: 'Common Log log₁₀(x)', value: Math.log10(x), formatted: fmtNum(Math.log10(x), { ...ctx, precision: 4 }) },
          ],
          steps: [`log_${base}(${x}) = ln(${x}) ÷ ln(${base}) = ${fmtNum(res, { ...ctx, precision: 4 })}`],
        };
      }
      if (mode === 'sqrt') {
        const x = num(inputs, 'value', { min: 0, label: 'Number' });
        const r = Math.sqrt(x);
        return {
          primary: { label: 'Square Root (√x)', value: r, formatted: fmtNum(r, { ...ctx, precision: Math.max(ctx.precision, 4) }) },
          secondary: [{ label: 'Exact Square Check', value: r * r, formatted: fmtNum(r * r, ctx) }],
          steps: [`√${x} = ${fmtNum(r, { ...ctx, precision: 6 })}`],
        };
      }
      if (mode === 'cbrt') {
        const x = num(inputs, 'value', { label: 'Number' });
        const r = Math.cbrt(x);
        return {
          primary: { label: 'Cube Root (∛x)', value: r, formatted: fmtNum(r, { ...ctx, precision: Math.max(ctx.precision, 4) }) },
          secondary: [{ label: 'Input Cubed', value: x * x * x, formatted: fmtNum(x * x * x, ctx) }],
          steps: [`∛${x} = ${fmtNum(r, { ...ctx, precision: 6 })}`],
        };
      }
      const base = num(inputs, 'base', { label: 'Base (x)' });
      const exp = num(inputs, 'exponent', { label: 'Exponent (y)' });
      const res = Math.pow(base, exp);
      return {
        primary: { label: `${base}^${exp}`, value: res, formatted: fmtNum(res, ctx) },
        secondary: [{ label: 'Scientific Notation', value: res.toExponential(4), formatted: res.toExponential(4) }],
        steps: [`${base}^${exp} = ${fmtNum(res, ctx)}`],
      };
    }

    case 'math_discrete': {
      const mode = String(params.mode || 'factorial');
      if (mode === 'factorial') {
        const n = Math.round(num(inputs, 'n', { min: 0, max: 170, label: 'Non-negative Integer (n ≤ 170)' }));
        let res = 1;
        for (let i = 2; i <= n; i++) res *= i;
        return {
          primary: { label: `${n}!`, value: res, formatted: res > 1e12 ? res.toExponential(6) : res.toLocaleString() },
          secondary: [{ label: 'Digits in Result', value: Math.floor(Math.log10(res || 1)) + 1, formatted: String(Math.floor(Math.log10(res || 1)) + 1) }],
          steps: [`${n}! = ${res > 1e12 ? res.toExponential(6) : res.toLocaleString()}`],
        };
      }
      if (mode === 'prime') {
        const n = Math.round(num(inputs, 'n', { min: 0, max: 1e12, label: 'Integer' }));
        if (n < 2) {
          return {
            primary: { label: 'Prime Check', value: 'Not Prime', formatted: `${n} is NOT Prime` },
            secondary: [{ label: 'Reason', value: 'Primes are integers ≥ 2', formatted: 'Integers < 2 are not prime' }],
            steps: [`${n} < 2, so it is not a prime number.`],
          };
        }
        let divisor = 0;
        for (let i = 2; i * i <= n; i++) {
          if (n % i === 0) { divisor = i; break; }
        }
        const isP = divisor === 0;
        return {
          primary: { label: 'Prime Status', value: isP ? 'Prime' : 'Composite', formatted: isP ? `${n} is PRIME` : `${n} is Composite` },
          secondary: [{ label: 'Smallest Factor', value: isP ? n : divisor, formatted: isP ? 'Only 1 and itself' : `Divisible by ${divisor}` }],
          steps: [isP ? `Tested divisors up to √${n} ≈ ${Math.floor(Math.sqrt(n))}; none divide ${n}.` : `${n} = ${divisor} × ${n / divisor}`],
        };
      }
      if (mode === 'gcd' || mode === 'lcm') {
        const nums = parseNumberList(str(inputs, 'numbers', '24, 36, 60')).map((x) => Math.abs(Math.round(x)));
        const g = nums.reduce((a, b) => {
          let x = a, y = b;
          while (y !== 0) { const t = y; y = x % y; x = t; }
          return x;
        });
        const l = nums.reduce((a, b) => {
          if (a === 0 || b === 0) return 0;
          let x = a, y = b;
          while (y !== 0) { const t = y; y = x % y; x = t; }
          return (a / x) * b;
        });
        return {
          primary: { label: mode === 'gcd' ? 'Greatest Common Divisor (GCD)' : 'Least Common Multiple (LCM)', value: mode === 'gcd' ? g : l, formatted: String(mode === 'gcd' ? g : l) },
          secondary: [
            { label: 'GCD', value: g, formatted: String(g) },
            { label: 'LCM', value: l, formatted: l.toLocaleString() },
          ],
          steps: [`Numbers: [${nums.join(', ')}] ⇒ GCD = ${g}, LCM = ${l}`],
        };
      }
      if (mode === 'probability') {
        const fav = num(inputs, 'favorable', { min: 0, label: 'Favorable Outcomes' });
        const total = num(inputs, 'total', { min: 1, label: 'Total Possible Outcomes' });
        if (fav > total) throw new CalculationError('Favorable outcomes cannot exceed total outcomes.');
        const p = fav / total;
        return {
          primary: { label: 'Probability P(A)', value: p, formatted: `${fmtNum(p * 100, ctx)}% (${fmtNum(p, { ...ctx, precision: 4 })})` },
          secondary: [{ label: 'Complement P(not A)', value: 1 - p, formatted: `${fmtNum((1 - p) * 100, ctx)}%` }],
          steps: [`P(A) = ${fav} ÷ ${total} = ${fmtNum(p, { ...ctx, precision: 4 })} (${fmtNum(p * 100, ctx)}%)`],
        };
      }
      // nPr / nCr
      const n = Math.round(num(inputs, 'n', { min: 0, max: 170, label: 'Total Items (n)' }));
      const r = Math.round(num(inputs, 'r', { min: 0, max: n, label: 'Selected Items (r)' }));
      const fact = (k: number) => { let res = 1; for (let i = 2; i <= k; i++) res *= i; return res; };
      const npr = fact(n) / fact(n - r);
      const ncr = npr / fact(r);
      const isComb = mode === 'combination';
      return {
        primary: { label: isComb ? `Combinations C(${n}, ${r})` : `Permutations P(${n}, ${r})`, value: isComb ? ncr : npr, formatted: (isComb ? ncr : npr).toLocaleString() },
        secondary: [
          { label: 'Permutations nPr', value: npr, formatted: npr.toLocaleString() },
          { label: 'Combinations nCr', value: ncr, formatted: ncr.toLocaleString() },
        ],
        steps: [
          isComb ? `C(${n},${r}) = ${n}! ÷ (${r}! × (${n}-${r})!) = ${ncr.toLocaleString()}` : `P(${n},${r}) = ${n}! ÷ (${n}-${r})! = ${npr.toLocaleString()}`,
        ],
      };
    }

    case 'math_statistics': {
      const mode = String(params.mode || 'stddev');
      if (mode === 'z_score') {
        const x = num(inputs, 'x', { label: 'Observed Value (x)' });
        const mean = num(inputs, 'mean', { label: 'Mean (μ)' });
        const sd = num(inputs, 'stdDev', { min: 1e-9, label: 'Standard Deviation (σ)' });
        const z = (x - mean) / sd;
        const cdf = normalCdf(z);
        return {
          primary: { label: 'Z-Score', value: z, formatted: fmtNum(z, { ...ctx, precision: 4 }) },
          secondary: [
            { label: 'Left-Tail Probability P(Z ≤ z)', value: cdf, formatted: `${fmtNum(cdf * 100, ctx)}%` },
            { label: 'Two-Tailed P-Value', value: 2 * (1 - normalCdf(Math.abs(z))), formatted: fmtNum(2 * (1 - normalCdf(Math.abs(z))), { ...ctx, precision: 5 }) },
          ],
          steps: [`z = (${x} - ${mean}) ÷ ${sd} = ${fmtNum(z, { ...ctx, precision: 4 })}`],
        };
      }
      if (mode === 'p_value') {
        const z = num(inputs, 'zScore', { label: 'Z-Score' });
        const oneTail = 1 - normalCdf(Math.abs(z));
        const twoTail = 2 * oneTail;
        return {
          primary: { label: 'Two-Tailed P-Value', value: twoTail, formatted: fmtNum(twoTail, { ...ctx, precision: 6 }) },
          secondary: [
            { label: 'One-Tailed P-Value', value: oneTail, formatted: fmtNum(oneTail, { ...ctx, precision: 6 }) },
            { label: 'Significant at α = 0.05?', value: twoTail < 0.05 ? 'Yes' : 'No', formatted: twoTail < 0.05 ? 'Yes (p < 0.05)' : 'No (p ≥ 0.05)' },
          ],
          steps: [`Normal CDF evaluated at |z| = ${Math.abs(z)}: two-tailed p = ${fmtNum(twoTail, { ...ctx, precision: 6 })}`],
        };
      }
      if (mode === 'confidence_interval') {
        const mean = num(inputs, 'mean', { label: 'Sample Mean (x̄)' });
        const sd = num(inputs, 'stdDev', { min: 0, label: 'Standard Deviation (s)' });
        const n = num(inputs, 'n', { min: 1, label: 'Sample Size (n)' });
        const conf = str(inputs, 'confidence', '95');
        const zMap: Record<string, number> = { '90': 1.645, '95': 1.96, '99': 2.576 };
        const z = zMap[conf] ?? 1.96;
        const moe = z * (sd / Math.sqrt(n));
        return {
          primary: { label: `${conf}% Confidence Interval`, value: `${fmtNum(mean - moe, ctx)} to ${fmtNum(mean + moe, ctx)}`, formatted: `${fmtNum(mean - moe, ctx)} – ${fmtNum(mean + moe, ctx)}` },
          secondary: [
            { label: 'Margin of Error (±)', value: moe, formatted: `±${fmtNum(moe, ctx)}` },
            { label: 'Standard Error (SE)', value: sd / Math.sqrt(n), formatted: fmtNum(sd / Math.sqrt(n), ctx) },
          ],
          steps: [`Margin of Error = ${z} × (${sd} ÷ √${n}) = ±${fmtNum(moe, ctx)}`],
        };
      }
      // Mean, Median, Mode, Variance, StdDev
      const nums = parseNumberList(str(inputs, 'numbers', '12, 15, 18, 22, 22, 27, 30'));
      const n = nums.length;
      const mean = nums.reduce((a, b) => a + b, 0) / n;
      const sorted = [...nums].sort((a, b) => a - b);
      const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];
      const freq = new Map<number, number>();
      nums.forEach((v) => freq.set(v, (freq.get(v) || 0) + 1));
      const maxFreq = Math.max(...freq.values());
      const modes = [...freq.entries()].filter(([, c]) => c === maxFreq).map(([v]) => v);
      const modeStr = maxFreq === 1 ? 'No mode (all unique)' : modes.join(', ');
      const sqDiffSum = nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0);
      const sampleVar = n > 1 ? sqDiffSum / (n - 1) : 0;
      const popVar = sqDiffSum / n;
      const sampleSd = Math.sqrt(sampleVar);

      const primary =
        mode === 'mean'
          ? { label: 'Mean (Average)', value: mean, formatted: fmtNum(mean, ctx) }
          : mode === 'median'
          ? { label: 'Median', value: median, formatted: fmtNum(median, ctx) }
          : mode === 'mode'
          ? { label: 'Mode', value: modeStr, formatted: modeStr }
          : mode === 'variance'
          ? { label: 'Sample Variance (s²)', value: sampleVar, formatted: fmtNum(sampleVar, ctx) }
          : { label: 'Sample Standard Deviation (s)', value: sampleSd, formatted: fmtNum(sampleSd, ctx) };

      return {
        primary,
        secondary: [
          { label: 'Mean', value: mean, formatted: fmtNum(mean, ctx) },
          { label: 'Median', value: median, formatted: fmtNum(median, ctx) },
          { label: 'Sample Std Dev (s)', value: sampleSd, formatted: fmtNum(sampleSd, ctx) },
          { label: 'Population Std Dev (σ)', value: Math.sqrt(popVar), formatted: fmtNum(Math.sqrt(popVar), ctx) },
        ],
        steps: [`n = ${n}, Mean = ${fmtNum(mean, ctx)}, Sample Variance = ${fmtNum(sampleVar, ctx)}, Std Dev = ${fmtNum(sampleSd, ctx)}`],
      };
    }

    case 'math_geometry_trig': {
      const mode = String(params.mode || 'circle');
      if (mode === 'circle') {
        const r = num(inputs, 'radius', { min: 0, label: 'Radius (r)' });
        const area = Math.PI * r * r;
        const circ = 2 * Math.PI * r;
        return {
          primary: { label: 'Circle Area', value: area, formatted: fmtNum(area, ctx) },
          secondary: [
            { label: 'Circumference', value: circ, formatted: fmtNum(circ, ctx) },
            { label: 'Diameter', value: 2 * r, formatted: fmtNum(2 * r, ctx) },
          ],
          steps: [`Area = π × ${r}² = ${fmtNum(area, ctx)}`, `Circumference = 2π × ${r} = ${fmtNum(circ, ctx)}`],
        };
      }
      if (mode === 'triangle') {
        const a = num(inputs, 'sideA', { min: 0.001, label: 'Side a' });
        const b = num(inputs, 'sideB', { min: 0.001, label: 'Side b' });
        const c = num(inputs, 'sideC', { min: 0.001, label: 'Side c' });
        if (a + b <= c || a + c <= b || b + c <= a) {
          throw new CalculationError('Triangle inequality violated: sum of any two sides must exceed the third.');
        }
        const s = (a + b + c) / 2;
        const area = Math.sqrt(s * (s - a) * (s - b) * (s - c));
        return {
          primary: { label: 'Triangle Area (Heron’s Formula)', value: area, formatted: fmtNum(area, ctx) },
          secondary: [
            { label: 'Perimeter', value: a + b + c, formatted: fmtNum(a + b + c, ctx) },
            { label: 'Semi-perimeter (s)', value: s, formatted: fmtNum(s, ctx) },
          ],
          steps: [`s = (${a}+${b}+${c}) ÷ 2 = ${fmtNum(s, ctx)}`, `Area = √(${fmtNum(s, ctx)}(s-a)(s-b)(s-c)) = ${fmtNum(area, ctx)}`],
        };
      }
      if (mode === 'surface_area') {
        const l = num(inputs, 'length', { min: 0, label: 'Length' });
        const w = num(inputs, 'width', { min: 0, label: 'Width' });
        const h = num(inputs, 'height', { min: 0, label: 'Height' });
        const sa = 2 * (l * w + w * h + h * l);
        return {
          primary: { label: 'Rectangular Prism Surface Area', value: sa, formatted: fmtNum(sa, ctx) },
          secondary: [{ label: 'Volume', value: l * w * h, formatted: fmtNum(l * w * h, ctx) }],
          steps: [`SA = 2(${l}×${w} + ${w}×${h} + ${h}×${l}) = ${fmtNum(sa, ctx)}`],
        };
      }
      if (mode === 'trig') {
        const angle = num(inputs, 'angle', { label: 'Angle' });
        const unit = str(inputs, 'unit', 'deg');
        const rad = unit === 'deg' ? (angle * Math.PI) / 180 : angle;
        const s = Math.sin(rad);
        const c = Math.cos(rad);
        const t = Math.abs(c) < 1e-12 ? Infinity : Math.tan(rad);
        return {
          primary: { label: 'sin(θ) / cos(θ) / tan(θ)', value: s, formatted: `sin=${fmtNum(s, { ...ctx, precision: 4 })}, cos=${fmtNum(c, { ...ctx, precision: 4 })}` },
          secondary: [
            { label: 'sin(θ)', value: s, formatted: fmtNum(s, { ...ctx, precision: 6 }) },
            { label: 'cos(θ)', value: c, formatted: fmtNum(c, { ...ctx, precision: 6 }) },
            { label: 'tan(θ)', value: Number.isFinite(t) ? t : 'Undefined', formatted: Number.isFinite(t) ? fmtNum(t, { ...ctx, precision: 6 }) : 'Undefined (90°/270°)' },
          ],
          steps: [`Angle = ${angle} ${unit} (${fmtNum(rad, { ...ctx, precision: 4 })} rad)`],
        };
      }
      const b = num(inputs, 'base', { min: 0, label: 'Width / Base' });
      const h = num(inputs, 'height', { min: 0, label: 'Height / Length' });
      return {
        primary: { label: 'Area', value: b * h, formatted: fmtNum(b * h, ctx) },
        secondary: [{ label: 'Perimeter', value: 2 * (b + h), formatted: fmtNum(2 * (b + h), ctx) }],
        steps: [`Area = ${b} × ${h} = ${fmtNum(b * h, ctx)}`],
      };
    }

    case 'math_physics': {
      const mode = String(params.mode || 'force');
      if (mode === 'force') {
        const m = num(inputs, 'mass', { min: 0, label: 'Mass (kg)' });
        const a = num(inputs, 'acceleration', { label: 'Acceleration (m/s²)' });
        const f = m * a;
        return {
          primary: { label: 'Force (Newtons)', value: f, formatted: `${fmtNum(f, ctx)} N` },
          secondary: [{ label: 'Kilogram-force (kgf)', value: f / 9.80665, formatted: `${fmtNum(f / 9.80665, ctx)} kgf` }],
          steps: [`F = m × a = ${m} kg × ${a} m/s² = ${fmtNum(f, ctx)} N`],
        };
      }
      if (mode === 'velocity') {
        const d = num(inputs, 'distance', { label: 'Displacement (m)' });
        const t = num(inputs, 'time', { min: 0.0001, label: 'Time (s)' });
        const v = d / t;
        return {
          primary: { label: 'Velocity', value: v, formatted: `${fmtNum(v, ctx)} m/s` },
          secondary: [{ label: 'In km/h', value: v * 3.6, formatted: `${fmtNum(v * 3.6, ctx)} km/h` }],
          steps: [`v = ${d} m ÷ ${t} s = ${fmtNum(v, ctx)} m/s`],
        };
      }
      if (mode === 'acceleration') {
        const v0 = num(inputs, 'initialVelocity', { label: 'Initial Velocity u (m/s)' });
        const v1 = num(inputs, 'finalVelocity', { label: 'Final Velocity v (m/s)' });
        const t = num(inputs, 'time', { min: 0.0001, label: 'Time Δt (s)' });
        const a = (v1 - v0) / t;
        return {
          primary: { label: 'Acceleration (a)', value: a, formatted: `${fmtNum(a, ctx)} m/s²` },
          secondary: [{ label: 'In g-force', value: a / 9.80665, formatted: `${fmtNum(a / 9.80665, ctx)} g` }],
          steps: [`a = (${v1} - ${v0}) ÷ ${t} = ${fmtNum(a, ctx)} m/s²`],
        };
      }
      // Density
      const m = num(inputs, 'mass', { min: 0, label: 'Mass (kg)' });
      const v = num(inputs, 'volume', { min: 0.000001, label: 'Volume (m³)' });
      const rho = m / v;
      return {
        primary: { label: 'Density (ρ)', value: rho, formatted: `${fmtNum(rho, ctx)} kg/m³` },
        secondary: [{ label: 'In g/cm³', value: rho / 1000, formatted: `${fmtNum(rho / 1000, ctx)} g/cm³` }],
        steps: [`ρ = ${m} kg ÷ ${v} m³ = ${fmtNum(rho, ctx)} kg/m³`],
      };
    }

    // ================= DATE & TIME =================
    case 'dt_operations': {
      const mode = String(params.mode || 'weekday');
      if (mode === 'unix') {
        const dir = str(inputs, 'direction', 'to_date');
        if (dir === 'to_unix') {
          const d = parseISO(str(inputs, 'dateStr', '2026-01-01T00:00:00Z'));
          if (!isValid(d)) throw new CalculationError('Enter a valid ISO date/time.');
          const ts = getUnixTime(d);
          return {
            primary: { label: 'Unix Timestamp (Seconds)', value: ts, formatted: String(ts) },
            secondary: [{ label: 'Milliseconds', value: ts * 1000, formatted: String(ts * 1000) }],
            steps: [`${d.toISOString()} = ${ts} seconds since 1970-01-01T00:00:00Z`],
          };
        }
        const ts = num(inputs, 'timestamp', { label: 'Unix Timestamp (Seconds)' });
        const d = new Date(ts * 1000);
        if (!isValid(d)) throw new CalculationError('Invalid Unix timestamp.');
        return {
          primary: { label: 'UTC Date & Time', value: d.toISOString(), formatted: d.toUTCString() },
          secondary: [{ label: 'ISO 8601', value: d.toISOString(), formatted: d.toISOString() }],
          steps: [`${ts} × 1000 ms = ${d.toISOString()}`],
        };
      }
      if (mode === 'unix_diff') {
        const t1 = num(inputs, 'ts1', { label: 'Start Unix Timestamp' });
        const t2 = num(inputs, 'ts2', { label: 'End Unix Timestamp' });
        const diff = t2 - t1;
        return {
          primary: { label: 'Difference (Seconds)', value: diff, formatted: `${diff.toLocaleString()} sec (${fmtNum(diff / 3600, ctx)} hrs)` },
          secondary: [{ label: 'Days', value: diff / 86400, formatted: `${fmtNum(diff / 86400, ctx)} days` }],
          steps: [`${t2} - ${t1} = ${diff} seconds`],
        };
      }
      if (mode === 'add_hours') {
        const base = parseISO(str(inputs, 'dateTime', '2026-01-01T09:00'));
        if (!isValid(base)) throw new CalculationError('Enter a valid date/time.');
        const hrs = num(inputs, 'hours', { label: 'Hours' });
        const sign = params.subtract ? -1 : 1;
        const res = addHours(base, sign * hrs);
        return {
          primary: { label: 'Resulting Date & Time', value: format(res, 'yyyy-MM-dd HH:mm'), formatted: format(res, 'MMM d, yyyy HH:mm') },
          secondary: [{ label: 'Day of Week', value: format(res, 'EEEE'), formatted: format(res, 'EEEE') }],
          steps: [`${format(base, 'PPP p')} ${sign > 0 ? '+' : '-'} ${hrs} hrs = ${format(res, 'PPP p')}`],
        };
      }
      if (mode === 'add_months_years') {
        const base = parseISO(str(inputs, 'date'));
        if (!isValid(base)) throw new CalculationError('Enter a valid date.');
        const amt = Math.round(num(inputs, 'amount', { label: params.unit === 'years' ? 'Years' : 'Months' }));
        const res = params.unit === 'years' ? addYears(base, amt) : addMonths(base, amt);
        return {
          primary: { label: 'Resulting Date', value: format(res, 'yyyy-MM-dd'), formatted: format(res, 'MMMM d, yyyy') },
          secondary: [{ label: 'Weekday', value: format(res, 'EEEE'), formatted: format(res, 'EEEE') }],
          steps: [`${format(base, 'PPP')} + ${amt} ${params.unit === 'years' ? 'years' : 'months'} = ${format(res, 'PPP')}`],
        };
      }
      if (mode === 'between_dates') {
        const s = parseISO(str(inputs, 'startDate'));
        const e = parseISO(str(inputs, 'endDate'));
        if (!isValid(s) || !isValid(e)) throw new CalculationError('Enter valid dates.');
        const days = differenceInCalendarDays(e, s);
        const val = params.unit === 'weeks' ? days / 7 : params.unit === 'months' ? differenceInMonths(e, s) : params.unit === 'years' ? differenceInYears(e, s) : days;
        return {
          primary: { label: `${String(params.unit || 'Days').toUpperCase()} Between Dates`, value: val, formatted: `${fmtNum(val, ctx)} ${params.unit || 'days'}` },
          secondary: [{ label: 'Exact Calendar Days', value: days, formatted: `${days} days` }],
          steps: [`Between ${format(s, 'PPP')} and ${format(e, 'PPP')} = ${fmtNum(val, ctx)} ${params.unit || 'days'}`],
        };
      }
      if (mode === 'leap_year') {
        const yr = Math.round(num(inputs, 'year', { min: 1, max: 9999, defaultVal: 2028, label: 'Year' }));
        const leap = (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
        return {
          primary: { label: 'Leap Year Check', value: leap ? 'Yes' : 'No', formatted: leap ? `${yr} IS a Leap Year (366 days)` : `${yr} is NOT a Leap Year (365 days)` },
          secondary: [{ label: 'February Days', value: leap ? 29 : 28, formatted: `${leap ? 29 : 28} days` }],
          steps: [`Gregorian rule check on ${yr}: divisible by 4 and (not 100 or divisible by 400) ⇒ ${leap}`],
        };
      }
      if (mode === 'days_in_month') {
        const yr = Math.round(num(inputs, 'year', { min: 1, max: 9999, defaultVal: 2026, label: 'Year' }));
        const mo = Math.round(num(inputs, 'month', { min: 1, max: 12, defaultVal: 2, label: 'Month (1–12)' }));
        const d = new Date(yr, mo - 1, 1);
        const days = getDaysInMonth(d);
        return {
          primary: { label: 'Days in Month', value: days, formatted: `${days} days` },
          secondary: [{ label: 'Month', value: format(d, 'MMMM yyyy'), formatted: format(d, 'MMMM yyyy') }],
          steps: [`${format(d, 'MMMM yyyy')} has ${days} days.`],
        };
      }
      if (mode === 'fiscal_year') {
        const d = parseISO(str(inputs, 'date'));
        if (!isValid(d)) throw new CalculationError('Enter a valid date.');
        const startMonth = Math.round(num(inputs, 'fyStartMonth', { min: 1, max: 12, defaultVal: 4, label: 'FY Start Month (4=India/UK, 10=US Fed)' }));
        const m = d.getMonth() + 1;
        const y = d.getFullYear();
        const fyStartYr = m >= startMonth ? y : y - 1;
        const fyEndYr = startMonth === 1 ? fyStartYr : fyStartYr + 1;
        const fyLabel = startMonth === 1 ? `FY ${fyStartYr}` : `FY ${fyStartYr}-${String(fyEndYr).slice(-2)}`;
        return {
          primary: { label: 'Fiscal Year', value: fyLabel, formatted: fyLabel },
          secondary: [{ label: 'Date Checked', value: format(d, 'PPP'), formatted: format(d, 'PPP') }],
          steps: [`With fiscal year starting month ${startMonth}, ${format(d, 'PPP')} falls in ${fyLabel}`],
        };
      }
      if (mode === 'workdays') {
        const s = parseISO(str(inputs, 'startDate'));
        const e = parseISO(str(inputs, 'endDate'));
        if (!isValid(s) || !isValid(e) || e < s) throw new CalculationError('Enter valid start and end dates.');
        const weekdays = eachDayOfInterval({ start: s, end: e }).filter((d) => !isWeekend(d)).length;
        return {
          primary: { label: 'Workdays (Mon–Fri)', value: weekdays, formatted: `${weekdays} workdays` },
          secondary: [{ label: 'Calendar Days', value: differenceInCalendarDays(e, s) + 1, formatted: `${differenceInCalendarDays(e, s) + 1} days` }],
          steps: [`Counted Monday–Friday days = ${weekdays}`],
        };
      }
      // Weekday / Date Format / Calendar
      const d = parseISO(str(inputs, 'date'));
      if (!isValid(d)) throw new CalculationError('Enter a valid date (YYYY-MM-DD).');
      return {
        primary: { label: 'Day of the Week', value: format(d, 'EEEE'), formatted: format(d, 'EEEE') },
        secondary: [
          { label: 'ISO Format', value: format(d, 'yyyy-MM-dd'), formatted: format(d, 'yyyy-MM-dd') },
          { label: 'US Format', value: format(d, 'MM/dd/yyyy'), formatted: format(d, 'MM/dd/yyyy') },
          { label: 'UK / India Format', value: format(d, 'dd/MM/yyyy'), formatted: format(d, 'dd/MM/yyyy') },
          { label: 'Leap Year?', value: isLeapYear(d) ? 'Yes' : 'No', formatted: isLeapYear(d) ? 'Yes' : 'No' },
        ],
        steps: [`${format(d, 'PPP')} is a ${format(d, 'EEEE')}.`],
      };
    }

    // ================= AGRICULTURE & ENVIRONMENT =================
    case 'agri_land_convert': {
      const val = num(inputs, 'value', { min: 0, label: 'Land Area' });
      const from = str(inputs, 'fromUnit', String(params.fromUnit || 'acre'));
      const to = str(inputs, 'toUnit', String(params.toUnit || 'hectare'));
      const res = convertUnit(val, from, to, AREA_UNITS);
      return {
        primary: { label: `Converted Area (${to})`, value: res, formatted: `${fmtNum(res, { ...ctx, precision: 4 })} ${to}` },
        secondary: [
          { label: 'Acres', value: convertUnit(val, from, 'acre', AREA_UNITS), formatted: `${fmtNum(convertUnit(val, from, 'acre', AREA_UNITS), { ...ctx, precision: 4 })} acres` },
          { label: 'Hectares', value: convertUnit(val, from, 'hectare', AREA_UNITS), formatted: `${fmtNum(convertUnit(val, from, 'hectare', AREA_UNITS), { ...ctx, precision: 4 })} ha` },
          { label: 'Square Meters', value: convertUnit(val, from, 'sqm', AREA_UNITS), formatted: `${fmtNum(convertUnit(val, from, 'sqm', AREA_UNITS), ctx)} m²` },
          { label: 'Square Feet', value: convertUnit(val, from, 'sqft', AREA_UNITS), formatted: `${fmtNum(convertUnit(val, from, 'sqft', AREA_UNITS), ctx)} ft²` },
        ],
        steps: [`${val} ${from} = ${fmtNum(res, { ...ctx, precision: 4 })} ${to}`],
      };
    }

    case 'agri_farming': {
      const mode = String(params.mode || 'crop_yield');
      const areaHa = num(inputs, 'areaHectares', { min: 0.01, label: 'Field Area (Hectares)' });
      if (mode === 'crop_yield') {
        const yieldPerHa = num(inputs, 'yieldPerHectareKg', { min: 1, label: 'Expected Yield (kg / Hectare)' });
        const totalKg = areaHa * yieldPerHa;
        return {
          primary: { label: 'Total Expected Harvest', value: totalKg / 1000, formatted: `${fmtNum(totalKg / 1000, ctx)} metric tonnes` },
          secondary: [
            { label: 'Total Kilograms', value: totalKg, formatted: `${fmtNum(totalKg, ctx)} kg` },
            { label: 'Quintals (100 kg)', value: totalKg / 100, formatted: `${fmtNum(totalKg / 100, ctx)} quintals` },
          ],
          steps: [`${areaHa} ha × ${yieldPerHa} kg/ha = ${fmtNum(totalKg, ctx)} kg (${fmtNum(totalKg / 1000, ctx)} tonnes)`],
        };
      }
      if (mode === 'seed_rate') {
        const rateKgHa = num(inputs, 'seedRateKgHa', { min: 0.1, label: 'Recommended Seed Rate (kg/ha)' });
        const germPct = num(inputs, 'germinationPct', { min: 10, max: 100, defaultVal: 90, label: 'Germination (%)' }) / 100;
        const totalKg = (areaHa * rateKgHa) / germPct;
        return {
          primary: { label: 'Seed Quantity Required', value: totalKg, formatted: `${fmtNum(totalKg, ctx)} kg` },
          secondary: [{ label: 'Unadjusted Seed Weight', value: areaHa * rateKgHa, formatted: `${fmtNum(areaHa * rateKgHa, ctx)} kg` }],
          steps: [`(${areaHa} ha × ${rateKgHa} kg/ha) ÷ ${germPct} germination = ${fmtNum(totalKg, ctx)} kg`],
        };
      }
      if (mode === 'fertilizer') {
        const nutrientTarget = num(inputs, 'targetNutrientKgHa', { min: 1, label: 'Target Nutrient (kg/ha)' });
        const gradePct = num(inputs, 'fertilizerGradePct', { min: 1, max: 100, defaultVal: 46, label: 'Nutrient % in Fertilizer (e.g. Urea=46% N)' }) / 100;
        const fertKg = (nutrientTarget * areaHa) / gradePct;
        return {
          primary: { label: 'Fertilizer Required', value: fertKg, formatted: `${fmtNum(fertKg, ctx)} kg (${Math.ceil(fertKg / 50)} × 50kg bags)` },
          secondary: [{ label: 'Total Pure Nutrient', value: nutrientTarget * areaHa, formatted: `${fmtNum(nutrientTarget * areaHa, ctx)} kg` }],
          steps: [`(${nutrientTarget} kg/ha × ${areaHa} ha) ÷ ${gradePct} = ${fmtNum(fertKg, ctx)} kg`],
        };
      }
      // Irrigation water
      const depthMm = num(inputs, 'depthMm', { min: 1, defaultVal: 50, label: 'Irrigation Depth (mm)' });
      const liters = areaHa * 10000 * depthMm; // 1 ha * 1mm = 10,000 L
      return {
        primary: { label: 'Irrigation Water Volume', value: liters / 1000, formatted: `${fmtNum(liters / 1000, ctx)} m³ (${liters.toLocaleString()} L)` },
        secondary: [{ label: 'Million Liters', value: liters / 1_000_000, formatted: `${fmtNum(liters / 1_000_000, { ...ctx, precision: 4 })} ML` }],
        steps: [`1 ha × 1 mm = 10,000 L ⇒ ${areaHa} ha × ${depthMm} mm = ${liters.toLocaleString()} liters`],
      };
    }

    case 'agri_water_energy': {
      const mode = String(params.mode || 'water_tank');
      if (mode === 'water_tank') {
        const shape = str(inputs, 'shape', 'cylinder');
        const heightM = num(inputs, 'heightM', { min: 0.1, label: 'Height / Depth (m)' });
        let volM3 = 0;
        if (shape === 'cylinder') {
          const diamM = num(inputs, 'diameterM', { min: 0.1, label: 'Diameter (m)' });
          volM3 = Math.PI * Math.pow(diamM / 2, 2) * heightM;
        } else {
          const lenM = num(inputs, 'lengthM', { min: 0.1, label: 'Length (m)' });
          const widM = num(inputs, 'widthM', { min: 0.1, label: 'Width (m)' });
          volM3 = lenM * widM * heightM;
        }
        return {
          primary: { label: 'Tank Capacity', value: volM3 * 1000, formatted: `${Math.round(volM3 * 1000).toLocaleString()} Liters` },
          secondary: [
            { label: 'Cubic Meters', value: volM3, formatted: `${fmtNum(volM3, ctx)} m³` },
            { label: 'US Gallons', value: volM3 * 264.172, formatted: `${Math.round(volM3 * 264.172).toLocaleString()} gal` },
          ],
          steps: [`Volume = ${fmtNum(volM3, ctx)} m³ = ${Math.round(volM3 * 1000).toLocaleString()} liters`],
        };
      }
      if (mode === 'rainfall') {
        const roofSqm = num(inputs, 'catchmentSqm', { min: 1, label: 'Catchment / Roof Area (m²)' });
        const rainMm = num(inputs, 'rainfallMm', { min: 0.1, label: 'Rainfall Depth (mm)' });
        const runoff = num(inputs, 'runoffCoeff', { min: 0.1, max: 1, defaultVal: 0.85, label: 'Runoff Coefficient (0.85 roof)' });
        const liters = roofSqm * rainMm * runoff;
        return {
          primary: { label: 'Harvestable Rainwater', value: liters, formatted: `${Math.round(liters).toLocaleString()} Liters` },
          secondary: [{ label: 'Cubic Meters', value: liters / 1000, formatted: `${fmtNum(liters / 1000, ctx)} m³` }],
          steps: [`${roofSqm} m² × ${rainMm} mm × ${runoff} = ${Math.round(liters).toLocaleString()} liters`],
        };
      }
      if (mode === 'solar') {
        const kw = num(inputs, 'systemKw', { min: 0.1, label: 'Solar Array Capacity (kW)' });
        const sunHours = num(inputs, 'peakSunHours', { min: 1, max: 12, defaultVal: 4.8, label: 'Peak Sun Hours / Day' });
        const perfRatio = num(inputs, 'performanceRatio', { min: 0.5, max: 0.95, defaultVal: 0.8, label: 'System Performance Ratio' });
        const dailyKwh = kw * sunHours * perfRatio;
        return {
          primary: { label: 'Estimated Daily Generation', value: dailyKwh, formatted: `${fmtNum(dailyKwh, ctx)} kWh/day` },
          secondary: [
            { label: 'Monthly Output', value: dailyKwh * 30, formatted: `${fmtNum(dailyKwh * 30, ctx)} kWh/mo` },
            { label: 'Annual Output', value: dailyKwh * 365, formatted: `${fmtNum(dailyKwh * 365, ctx)} kWh/yr` },
          ],
          steps: [`${kw} kW × ${sunHours} hrs × ${perfRatio} PR = ${fmtNum(dailyKwh, ctx)} kWh/day`],
        };
      }
      if (mode === 'wind') {
        const radiusM = num(inputs, 'bladeRadiusM', { min: 0.5, label: 'Rotor Blade Radius (m)' });
        const windMs = num(inputs, 'windSpeedMs', { min: 1, max: 40, label: 'Wind Speed (m/s)' });
        const cp = num(inputs, 'cp', { min: 0.1, max: 0.59, defaultVal: 0.35, label: 'Power Coefficient Cp (max 0.59 Betz)' });
        const area = Math.PI * radiusM * radiusM;
        const watts = 0.5 * 1.225 * area * Math.pow(windMs, 3) * cp;
        return {
          primary: { label: 'Estimated Electrical Power', value: watts / 1000, formatted: `${fmtNum(watts / 1000, ctx)} kW (${Math.round(watts)} W)` },
          secondary: [{ label: 'Swept Area', value: area, formatted: `${fmtNum(area, ctx)} m²` }],
          steps: [`P = 0.5 × 1.225 × ${fmtNum(area, ctx)} × ${windMs}³ × ${cp} = ${Math.round(watts)} W`],
        };
      }
      if (mode === 'battery') {
        const volts = num(inputs, 'voltage', { min: 1, defaultVal: 12, label: 'Battery Voltage (V)' });
        const ah = num(inputs, 'ampHours', { min: 0.1, label: 'Capacity (Ah)' });
        const loadWatts = num(inputs, 'loadWatts', { min: 1, defaultVal: 100, label: 'Connected Load (Watts)' });
        const dod = num(inputs, 'dod', { min: 10, max: 100, defaultVal: 80, label: 'Usable Depth of Discharge (%)' }) / 100;
        const wh = volts * ah * dod;
        const hours = wh / loadWatts;
        return {
          primary:
            params.subMode === 'capacity'
              ? { label: 'Usable Energy Capacity', value: wh, formatted: `${fmtNum(wh, ctx)} Wh (${fmtNum(wh / 1000, ctx)} kWh)` }
              : { label: 'Estimated Battery Runtime', value: hours, formatted: `${fmtNum(hours, ctx)} hours` },
          secondary: [
            { label: 'Total Stored Energy', value: volts * ah, formatted: `${fmtNum(volts * ah, ctx)} Wh` },
            { label: 'Usable Energy', value: wh, formatted: `${fmtNum(wh, ctx)} Wh` },
          ],
          steps: [`Usable Wh = ${volts}V × ${ah}Ah × ${(dod * 100).toFixed(0)}% = ${fmtNum(wh, ctx)} Wh ÷ ${loadWatts}W = ${fmtNum(hours, ctx)} hrs`],
        };
      }
      if (mode === 'water_pump') {
        const flowLpm = num(inputs, 'flowLpm', { min: 1, label: 'Flow Rate (Liters/min)' });
        const headM = num(inputs, 'headM', { min: 1, label: 'Total Dynamic Head (m)' });
        const eff = num(inputs, 'efficiency', { min: 15, max: 95, defaultVal: 60, label: 'Pump Efficiency (%)' }) / 100;
        // Hydraulic power (kW) = (Q(m3/s) * rho * g * H) / 1000
        const qM3s = flowLpm / 60000;
        const kw = (qM3s * 1000 * 9.81 * headM) / 1000 / eff;
        const hp = kw * 1.34102;
        return {
          primary: { label: 'Required Pump Power', value: hp, formatted: `${fmtNum(hp, ctx)} HP (${fmtNum(kw, ctx)} kW)` },
          secondary: [{ label: 'Electrical Input (kW)', value: kw, formatted: `${fmtNum(kw, ctx)} kW` }],
          steps: [`P = (${flowLpm} L/min × ${headM} m × 9.81) ÷ (60,000 × ${eff}) = ${fmtNum(kw, ctx)} kW = ${fmtNum(hp, ctx)} HP`],
        };
      }
      // Carbon footprint / GHG emissions / Water consumption / Energy savings
      const elecKwh = inputs.electricityKwhYear !== undefined ? num(inputs, 'electricityKwhYear', { min: 0, defaultVal: 0, label: 'Annual Electricity (kWh)' }) : 0;
      const fuelLiters = inputs.fuelLitersYear !== undefined ? num(inputs, 'fuelLitersYear', { min: 0, defaultVal: 0, label: 'Annual Petrol/Diesel (Liters)' }) : 0;
      const factorElec = 0.45; // kg CO2e / kWh global average baseline
      const factorFuel = 2.31; // kg CO2e / liter petrol baseline
      const kgCo2 = elecKwh * factorElec + fuelLiters * factorFuel;
      return {
        primary: { label: 'Estimated Annual Emissions', value: kgCo2 / 1000, formatted: `${fmtNum(kgCo2 / 1000, ctx)} tonnes CO₂e/yr` },
        secondary: [
          { label: 'Total kg CO₂e', value: kgCo2, formatted: `${Math.round(kgCo2).toLocaleString()} kg CO₂e` },
          { label: 'From Electricity (~0.45 kg/kWh)', value: elecKwh * factorElec, formatted: `${Math.round(elecKwh * factorElec)} kg` },
          { label: 'From Fuel (~2.31 kg/L)', value: fuelLiters * factorFuel, formatted: `${Math.round(fuelLiters * factorFuel)} kg` },
        ],
        steps: [`(${elecKwh} kWh × 0.45) + (${fuelLiters} L × 2.31) = ${Math.round(kgCo2)} kg CO₂e/year`],
      };
    }

    default:
      throw new CalculationError(`Unknown tech/math/date/agri engine: ${engineId}`);
  }
}
