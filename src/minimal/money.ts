// minimal — přesná práce s částkami. Nikdy nesčítej floaty: 0.1 + 0.2 !== 0.3.
// Částky drž jako desítkový řetězec ("12450.00") nebo číslo z API; uvnitř se počítá v celých
// nejmenších jednotkách (haléře, centy) přes BigInt.

export type AmountValue = number | string | null | undefined;

/** Počet desetinných míst měny podle ISO 4217 (CZK, EUR 2; JPY 0). */
export function currencyDigits(currency: string = 'CZK'): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

const DECIMAL = /^([+-])?(\d*)(?:\.(\d*))?$/;

function numberToPlain(n: number): string {
  if (!Number.isFinite(n) || Math.abs(n) >= 1e21) throw new RangeError(`Neplatná částka: ${n}`);
  const s = String(n);
  return /e/i.test(s) ? n.toFixed(12) : s;
}

/** Převede částku na celé nejmenší jednotky. Zaokrouhluje matematicky (polovina od nuly). */
export function toMinor(value: AmountValue, digits = 2): bigint | null {
  if (value == null || value === '') return null;
  const raw = typeof value === 'number' ? numberToPlain(value) : String(value);
  const s = raw.trim().replace(/[\s  ]/g, '').replace('−', '-').replace(',', '.');
  const m = DECIMAL.exec(s);
  if (!m || (m[2] === '' && (m[3] ?? '') === '')) throw new RangeError(`Neplatná částka: ${value}`);
  const frac = m[3] ?? '';
  let minor = BigInt((m[2] || '0') + frac.slice(0, digits).padEnd(digits, '0'));
  if (frac.length > digits && frac[digits] >= '5') minor += 1n;
  return m[1] === '-' ? -minor : minor;
}

/** Celé nejmenší jednotky → desítkový řetězec ("-1250.00"). */
export function fromMinor(minor: bigint, digits = 2): string {
  const neg = minor < 0n;
  const abs = (neg ? -minor : minor).toString().padStart(digits + 1, '0');
  const int = abs.slice(0, abs.length - digits);
  const frac = digits ? '.' + abs.slice(-digits) : '';
  return (neg ? '-' : '') + int + frac;
}

function divRound(a: bigint, b: bigint): bigint {
  const neg = a < 0n;
  const abs = neg ? -a : a;
  let q = abs / b;
  if ((abs % b) * 2n >= b) q += 1n;
  return neg ? -q : q;
}

/** Součet částek. Prázdné hodnoty přeskočí. Vrací desítkový řetězec. */
export function sumAmounts(values: Iterable<AmountValue>, digits = 2): string {
  let total = 0n;
  for (const v of values) total += toMinor(v, digits) ?? 0n;
  return fromMinor(total, digits);
}

/** Cena × množství (množství až na 6 desetinných míst), zaokrouhleno na měnu. */
export function multiplyAmount(price: AmountValue, quantity: AmountValue, digits = 2): string {
  const p = toMinor(price, digits) ?? 0n;
  const q = toMinor(quantity, 6) ?? 0n;
  return fromMinor(divRound(p * q, 1_000_000n), digits);
}

/** rate % z částky (sazba až na 2 desetinná místa), zaokrouhleno na měnu. */
export function percentOf(amount: AmountValue, rate: number, digits = 2): string {
  const a = toMinor(amount, digits) ?? 0n;
  const r = toMinor(rate, 2) ?? 0n;
  return fromMinor(divRound(a * r, 10_000n), digits);
}

/** Porovnání pro řazení tabulky. */
export function compareAmounts(a: AmountValue, b: AmountValue): number {
  const x = toMinor(a, 6) ?? 0n;
  const y = toMinor(b, 6) ?? 0n;
  return x < y ? -1 : x > y ? 1 : 0;
}

export interface VatLine { base: AmountValue; rate: number }
export interface VatRow { rate: number; base: string; vat: string; total: string }
export interface VatBreakdown { rows: VatRow[]; base: string; vat: string; total: string }

/**
 * Rekapitulace DPH: základ sečtený po sazbách, daň zaokrouhlená za každou sazbu.
 * Sazby s nulovým základem vynechá. Řazeno od nejvyšší sazby.
 */
export function vatBreakdown(lines: VatLine[], digits = 2): VatBreakdown {
  const byRate = new Map<number, bigint>();
  for (const l of lines) byRate.set(l.rate, (byRate.get(l.rate) ?? 0n) + (toMinor(l.base, digits) ?? 0n));
  const rows: VatRow[] = [];
  let base = 0n, vat = 0n;
  for (const [rate, b] of [...byRate].sort((x, y) => y[0] - x[0])) {
    if (b === 0n) continue;
    const v = toMinor(percentOf(fromMinor(b, digits), rate, digits), digits)!;
    rows.push({ rate, base: fromMinor(b, digits), vat: fromMinor(v, digits), total: fromMinor(b + v, digits) });
    base += b;
    vat += v;
  }
  return { rows, base: fromMinor(base, digits), vat: fromMinor(vat, digits), total: fromMinor(base + vat, digits) };
}
