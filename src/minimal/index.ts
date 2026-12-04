// minimal — veřejné API. Importuj odsud: import { DataTable, amountColumn, … } from '@/minimal';
export { MinimalProvider } from './MinimalProvider';
export { minimalTheme, minimalDarkTheme } from './theme';

export { DataTable, totalsByCurrency, type DataTableProps, type TotalsRow, type TotalsOptions } from './DataTable';
export { textColumn, amountColumn, currencyColumn, dateColumn, docNumberColumn, statusColumn, type Sortable } from './columns';
export { Amount, CurrencyCode, DocNumber, EmptyValue, StatusText } from './display';
export { Page, Section, Actions, Fields, FilterBar, LoadError, alertTitle } from './layout';
export { MoneyInput, DecimalInput, DateInput, type MoneyInputProps, type DecimalInputProps } from './inputs';
export { VatSummary } from './VatSummary';
export { useConfirm, type ConfirmOptions } from './useConfirm';

export { documentStatus, DUE_SOON_DAYS, type DocumentState, type Status, type StatusKind } from './status';
export {
  formatAmount, formatMoney, formatPercent, formatRate, formatDate, formatDateLong,
  currencyLabel, plural, days, EMPTY, MINUS, NBSP, type DateValue,
} from './format';
export {
  toMinor, fromMinor, sumAmounts, multiplyAmount, percentOf, compareAmounts, vatBreakdown, currencyDigits,
  type AmountValue, type VatLine, type VatRow, type VatBreakdown,
} from './money';
