// minimal — zobrazení hodnot: částka, prázdná hodnota, číslo dokladu, stav.
import type { ReactNode } from 'react';
import { EMPTY, currencyLabel, formatAmount, formatMoney } from './format';
import type { AmountValue } from './money';
import type { Status } from './status';

/** Prázdná hodnota: „–“ v ink-subtle. Nikdy prázdná buňka ani „N/A“. Nula není prázdná: 0,00. */
export function EmptyValue() {
  return <span className="mn-empty">{EMPTY}</span>;
}

/**
 * Částka: vpravo, tabular-nums, české formátování. Záporná s pravým minus, barva ink.
 * `showCurrency` jen pro samostatnou částku mimo tabulku (v tabulce je měna v záhlaví nebo ve sloupci Měna).
 */
export function Amount({ value, currency = 'CZK', showCurrency = false }: {
  value: AmountValue;
  currency?: string;
  showCurrency?: boolean;
}) {
  if (value == null || value === '') return <EmptyValue />;
  return <span className="mn-num">{showCurrency ? formatMoney(value, currency) : formatAmount(value, { currency })}</span>;
}

/** Kód měny ve sloupci Měna: „CZK“, „EUR“. */
export function CurrencyCode({ currency }: { currency?: string | null }) {
  return currency ? <span className="mn-code">{currency}</span> : <EmptyValue />;
}

/** Číslo dokladu, VS, IBAN – neproporcionální písmo, kde záleží na každém znaku. */
export function DocNumber({ children }: { children?: ReactNode }) {
  return children == null || children === '' ? <EmptyValue /> : <span className="mn-code">{children}</span>;
}

/** Stav dokladu: text s fakty a malá čtvercová značka. Ne Tag, ne Badge. */
export function StatusText({ status }: { status: Status }) {
  return <span className={`mn-status mn-status-${status.kind}`}>{status.text}</span>;
}

export { currencyLabel };
