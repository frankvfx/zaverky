// minimal — české formáty čísel a dat. Výstup je deterministický (nezávisí na verzi ICU).
import dayjs, { type Dayjs } from 'dayjs';
import 'dayjs/locale/cs';
import { currencyDigits, toMinor, type AmountValue } from './money';

export const NBSP = ' ';
export const MINUS = '−';
export const EMPTY = '–';

export interface AmountFormat {
  /** Měna určuje počet desetinných míst (výchozí CZK = 2). */
  currency?: string;
  /** Přebije počet desetinných míst měny. */
  digits?: number;
}

/** 12450 → "12 450,00"; −1250 → "−1 250,00" (pravé minus, nezlomitelná mezera); null → "–" */
export function formatAmount(value: AmountValue, opts: AmountFormat = {}): string {
  const digits = opts.digits ?? currencyDigits(opts.currency);
  const minor = toMinor(value, digits);
  if (minor == null) return EMPTY;
  const neg = minor < 0n;
  const abs = (neg ? -minor : minor).toString().padStart(digits + 1, '0');
  const int = abs.slice(0, abs.length - digits).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  const frac = digits ? ',' + abs.slice(-digits) : '';
  return (neg ? MINUS : '') + int + frac;
}

/** Označení měny za částkou: CZK → "Kč", ostatní ISO kód ("EUR"). */
export function currencyLabel(currency: string = 'CZK'): string {
  return currency === 'CZK' ? 'Kč' : currency;
}

/** Jedna samostatná částka s měnou: "15 064,50 Kč", "1 250,00 EUR". */
export function formatMoney(value: AmountValue, currency: string = 'CZK'): string {
  const s = formatAmount(value, { currency });
  return s === EMPTY ? s : `${s}${NBSP}${currencyLabel(currency)}`;
}

/** 21 → "21 %"; 12.5 → "12,5 %" */
export function formatPercent(rate: number): string {
  return `${String(rate).replace('.', ',').replace('-', MINUS)}${NBSP}%`;
}

/** Kurz ČNB: (25.125, "EUR") → "1 EUR = 25,125 Kč" */
export function formatRate(rate: AmountValue, currency: string): string {
  return `1${NBSP}${currency} = ${formatAmount(rate, { digits: 3 })}${NBSP}Kč`;
}

export type DateValue = string | Date | Dayjs | null | undefined;

function toDay(value: DateValue): Dayjs | null {
  if (value == null || value === '') return null;
  const d = dayjs(value); // "2026-12-04" čte jako místní datum, ne UTC
  return d.isValid() ? d : null;
}

/** Datum v tabulce a formuláři: "04.12.2026" (stejná šířka). */
export function formatDate(value: DateValue): string {
  return toDay(value)?.format('DD.MM.YYYY') ?? EMPTY;
}

// 2. pád: dayjs/locale/cs vrací 1. pád („4. prosinec“), což je česky špatně.
const MONTHS_GENITIVE = ['ledna', 'února', 'března', 'dubna', 'května', 'června',
  'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];

/** Datum v textu: "4. prosince 2026". */
export function formatDateLong(value: DateValue): string {
  const d = toDay(value);
  return d ? `${d.date()}.${NBSP}${MONTHS_GENITIVE[d.month()]} ${d.year()}` : EMPTY;
}

/** Česká množná čísla: 1 den, 2 dny, 5 dní. */
export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n);
  return a === 1 ? one : a >= 2 && a <= 4 ? few : many;
}

export function days(n: number): string {
  return `${n}${NBSP}${plural(n, 'den', 'dny', 'dní')}`;
}

export { toDay };
