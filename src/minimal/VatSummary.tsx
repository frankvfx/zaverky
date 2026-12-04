// minimal — rekapitulace DPH na konci dokladu a jedna velká částka k úhradě.
import { currencyLabel, formatAmount, formatDate, formatMoney, formatPercent, formatRate, type DateValue } from './format';
import { currencyDigits, multiplyAmount, vatBreakdown, type AmountValue, type VatLine } from './money';

export function VatSummary({ lines, currency = 'CZK', exchangeRate, dueLabel = 'K úhradě' }: {
  /** Základ a sazba za každou položku – součty po sazbách a zaokrouhlení spočítá komponenta. */
  lines: VatLine[];
  currency?: string;
  /** U dokladu v cizí měně: kurz ČNB ke dni zdanitelného plnění. DPH se pak uvede i v Kč. */
  exchangeRate?: { rate: AmountValue; date: DateValue };
  dueLabel?: string;
}) {
  const digits = currencyDigits(currency);
  const vb = vatBreakdown(lines, digits);
  const fa = (v: AmountValue) => formatAmount(v, { digits });
  const cl = currencyLabel(currency);
  const foreign = currency !== 'CZK' && exchangeRate;
  return (
    <table className="mn-summary">
      <thead>
        <tr><th>Sazba DPH</th><th>Základ ({cl})</th><th>DPH ({cl})</th><th>Celkem ({cl})</th></tr>
      </thead>
      <tbody>
        {vb.rows.map((r) => (
          <tr key={r.rate}><td>{formatPercent(r.rate)}</td><td>{fa(r.base)}</td><td>{fa(r.vat)}</td><td>{fa(r.total)}</td></tr>
        ))}
        <tr className="mn-summary-total"><td>Celkem</td><td>{fa(vb.base)}</td><td>{fa(vb.vat)}</td><td>{fa(vb.total)}</td></tr>
        <tr className="mn-summary-due"><td colSpan={3}>{dueLabel}</td><td>{formatMoney(vb.total, currency)}</td></tr>
      </tbody>
      {foreign && (
        <caption>
          DPH v Kč {formatMoney(multiplyAmount(vb.vat, exchangeRate.rate), 'CZK')} · kurz ČNB {formatRate(exchangeRate.rate, currency)} k {formatDate(exchangeRate.date)}
        </caption>
      )}
    </table>
  );
}
