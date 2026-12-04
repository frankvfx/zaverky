// minimal — jediná tabulka aplikace. Obaluje antd Table: size small, sticky, bez mřížky,
// 50 řádků na stránku, silné čáry, součty z CELÉ sady dat (ne z aktuální stránky).
import type { ReactNode } from 'react';
import { Table, type TableColumnType, type TableProps } from 'antd';
import { Amount, CurrencyCode } from './display';
import { currencyDigits, sumAmounts, type AmountValue } from './money';

/** Jeden řádek součtu. `values` podle klíče sloupce (key nebo dataIndex). */
export interface TotalsRow {
  key: string;
  label: ReactNode;
  values: Record<string, ReactNode>;
}

export type DataTableProps<T> = Omit<TableProps<T>, 'size' | 'bordered' | 'summary' | 'columns' | 'rowKey'> & {
  columns: TableColumnType<T>[];
  rowKey: NonNullable<TableProps<T>['rowKey']>;
  /**
   * Řádky součtu pod silnou čarou. Spočítej je z celé vyfiltrované sady
   * (ze serveru, nebo `totalsByCurrency(všechnyŘádky, …)`), nikdy jen z aktuální stránky.
   */
  totals?: TotalsRow[];
  /** Text prázdné tabulky: co tu bude a jak to vytvořit. „Žádné faktury. Vytvořte první tlačítkem Nová faktura.“ */
  emptyText: ReactNode;
  /** Hustotu volí uživatel (předvolba), ne designér. compact = 28 px, comfortable = 36 px. */
  density?: 'compact' | 'comfortable';
};

const columnKey = <T,>(c: TableColumnType<T>): string =>
  String(c.key ?? (Array.isArray(c.dataIndex) ? c.dataIndex.join('.') : c.dataIndex ?? ''));

export function DataTable<T extends object>({
  columns, totals, emptyText, density = 'compact', pagination, className, sticky = true, locale, ...rest
}: DataTableProps<T>) {
  // Výběrový checkbox a rozbalovací šipka přidávají sloupec před daty
  const offset = (rest.rowSelection ? 1 : 0) + (rest.expandable?.expandedRowRender ? 1 : 0);
  const keys = columns.map(columnKey);

  const summary = totals?.length
    ? () => (
        <Table.Summary fixed>
          {totals.map((row) => {
            // Popisek zabere všechny sloupce před prvním sloupcem se součtem (alespoň jeden)
            let first = keys.findIndex((k) => k in row.values);
            if (first < 0) first = keys.length;
            if (first === 0 && offset === 0) first = 1;
            return (
              <Table.Summary.Row key={row.key}>
                <Table.Summary.Cell index={0} colSpan={offset + first}>{row.label}</Table.Summary.Cell>
                {keys.slice(first).map((k, i) => (
                  <Table.Summary.Cell key={k} index={offset + first + i} align={columns[first + i].align}>
                    {row.values[k] ?? null}
                  </Table.Summary.Cell>
                ))}
              </Table.Summary.Row>
            );
          })}
        </Table.Summary>
      )
    : undefined;

  return (
    <Table<T>
      {...rest}
      columns={columns}
      className={`mn-data-table ${className ?? ''}`}
      size={density === 'compact' ? 'small' : 'middle'}
      sticky={sticky}
      summary={summary}
      locale={{ emptyText, ...locale }}
      pagination={
        pagination === false
          ? false
          : {
              pageSize: 50,
              showSizeChanger: false,
              hideOnSinglePage: true,
              showTotal: (total, range) => `${range[0]}–${range[1]} z ${total}`,
              ...pagination,
            }
      }
    />
  );
}

type Key<T> = Extract<keyof T, string>;

export interface TotalsOptions<T> {
  /** Sloupce částek v měně dokladu – sčítají se zvlášť za každou měnu. */
  amountKeys: Key<T>[];
  /** Sloupec s kódem měny. Bez něj se vše bere jako CZK. */
  currencyKey?: Key<T>;
  /** Sloupce přepočtené na Kč – při více měnách přibude řádek „Celkem v Kč“. */
  czkKeys?: Key<T>[];
  /** Které řádky započítat. Výchozí: vše kromě konceptů a storen (pole `state`). */
  include?: (row: T) => boolean;
}

const defaultInclude = (row: object) => {
  const state = (row as { state?: unknown }).state;
  return state !== 'draft' && state !== 'cancelled';
};

/**
 * Součty po měnách z CELÉ sady řádků. Nikdy nesčítá přes měny.
 * Jedna měna → jeden řádek „Celkem (n)“. Více měn → řádek za každou měnu
 * a při `czkKeys` ještě „Celkem v Kč (n)“.
 */
export function totalsByCurrency<T extends object>(rows: readonly T[], opts: TotalsOptions<T>): TotalsRow[] {
  const include = opts.include ?? defaultInclude;
  const groups = new Map<string, T[]>();
  for (const r of rows) {
    if (!include(r)) continue;
    const cur = opts.currencyKey ? String(r[opts.currencyKey] ?? 'CZK') : 'CZK';
    groups.set(cur, [...(groups.get(cur) ?? []), r]);
  }
  const czkKeys = opts.czkKeys ?? [];
  const sumCell = (list: T[], k: Key<T>, cur: string) => (
    <Amount value={sumAmounts(list.map((r) => r[k] as AmountValue), currencyDigits(cur))} currency={cur} />
  );
  const multi = groups.size > 1;
  const out: TotalsRow[] = [...groups].map(([cur, list]) => {
    const values: Record<string, ReactNode> = {};
    for (const k of opts.amountKeys) values[k] = sumCell(list, k, cur);
    for (const k of czkKeys) values[k] = sumCell(list, k, 'CZK');
    if (opts.currencyKey) values[opts.currencyKey] = <CurrencyCode currency={cur} />;
    return { key: cur, label: `Celkem (${list.length})`, values };
  });
  if (multi && czkKeys.length) {
    const all = [...groups.values()].flat();
    const values: Record<string, ReactNode> = {};
    for (const k of czkKeys) values[k] = sumCell(all, k, 'CZK');
    out.push({ key: '__czk', label: `Celkem v Kč (${all.length})`, values });
  }
  return out;
}
