// minimal — sloupce tabulky. Každý sloupec skládej z těchto funkcí; max. 8 datových sloupců.
import type { ComponentType, ReactNode } from 'react';
import type { TableColumnType } from 'antd';
import { Amount, CurrencyCode, DocNumber, EmptyValue, StatusText } from './display';
import { currencyLabel, toDay } from './format';
import { compareAmounts, type AmountValue } from './money';
import type { Status } from './status';

type Key<T> = Extract<keyof T, string>;

/** Řazení: true = v prohlížeči (lokální data), 'server' = řadí API přes onChange tabulky. */
export type Sortable = boolean | 'server';

const sorterFor = <T,>(sortable: Sortable | undefined, compare: (a: T, b: T) => number) =>
  sortable === 'server' ? { sorter: true as const } : sortable ? { sorter: compare } : {};

/** Text vlevo, zkrácený výpustkou; prázdný → „–“. */
export function textColumn<T>(title: string, dataIndex: Key<T>, opts: { sortable?: Sortable; width?: number } = {}): TableColumnType<T> {
  return {
    key: dataIndex,
    title,
    dataIndex,
    width: opts.width,
    ellipsis: true,
    render: (v: ReactNode) => (v == null || v === '' ? <EmptyValue /> : v),
    ...sorterFor<T>(opts.sortable, (a, b) => String(a[dataIndex] ?? '').localeCompare(String(b[dataIndex] ?? ''), 'cs')),
  };
}

/**
 * Částka vpravo. Jedna měna v pohledu → `currency` (měna se přidá do záhlaví: „Celkem (Kč)“).
 * Více měn → `currencyKey` (záhlaví bez měny, vedle dej currencyColumn).
 */
export function amountColumn<T>(
  title: string,
  dataIndex: Key<T>,
  opts: { currency?: string; currencyKey?: Key<T>; sortable?: Sortable } = {},
): TableColumnType<T> {
  return {
    key: dataIndex,
    title: opts.currency ? `${title} (${currencyLabel(opts.currency)})` : title,
    dataIndex,
    align: 'right',
    render: (v: AmountValue, r: T) => (
      <Amount value={v} currency={opts.currencyKey ? String(r[opts.currencyKey] ?? 'CZK') : opts.currency} />
    ),
    ...sorterFor<T>(opts.sortable, (a, b) => compareAmounts(a[dataIndex] as AmountValue, b[dataIndex] as AmountValue)),
  };
}

/** Sloupec „Měna“ (ISO kód) hned vpravo od částky – jen když pohled obsahuje víc měn. */
export function currencyColumn<T>(dataIndex: Key<T>): TableColumnType<T> {
  return { key: dataIndex, title: 'Měna', dataIndex, width: 64, render: (v: string) => <CurrencyCode currency={v} /> };
}

/** Datum „04.12.2026“. */
export function dateColumn<T>(title: string, dataIndex: Key<T>, opts: { sortable?: Sortable } = {}): TableColumnType<T> {
  return {
    key: dataIndex,
    title,
    dataIndex,
    width: 104,
    render: (v: string | null) => <span>{toDay(v)?.format('DD.MM.YYYY') ?? <EmptyValue />}</span>,
    ...sorterFor<T>(opts.sortable, (a, b) =>
      (toDay(a[dataIndex] as string)?.valueOf() ?? 0) - (toDay(b[dataIndex] as string)?.valueOf() ?? 0)),
  };
}

type LinkComponent = ComponentType<{ href: string; children: ReactNode }>;
const PlainLink: LinkComponent = ({ href, children }) => <a href={href}>{children}</a>;

/**
 * Číslo dokladu jako odkaz na detail. Jediný odkaz v řádku – žádný sloupec „Akce“.
 * `Link` = odkaz routeru (Next.js Link, react-router Link); výchozí je <a>.
 */
export function docNumberColumn<T>(
  title: string,
  dataIndex: Key<T>,
  opts: { href: (row: T) => string; Link?: LinkComponent; sortable?: Sortable },
): TableColumnType<T> {
  const Link = opts.Link ?? PlainLink;
  return {
    key: dataIndex,
    title,
    dataIndex,
    width: 120,
    render: (v: string | null, r: T) => (v ? <Link href={opts.href(r)}><DocNumber>{v}</DocNumber></Link> : <EmptyValue />),
    ...sorterFor<T>(opts.sortable, (a, b) => String(a[dataIndex] ?? '').localeCompare(String(b[dataIndex] ?? ''))),
  };
}

/** Stav dokladu jako text s fakty. `getStatus` typicky `(r) => documentStatus(r)`. */
export function statusColumn<T>(title: string, getStatus: (row: T) => Status): TableColumnType<T> {
  return { key: '__status', title, width: 168, render: (_: unknown, r: T) => <StatusText status={getStatus(r)} /> };
}
