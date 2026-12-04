/**
 * Sestaví hodnoty firmy po letech. Každá závěrka dává běžné období svého roku
 * a minulé období roku N−1. Rok bez vlastní závěrky se doplní z minulého
 * období následující závěrky (označeno jako odvozené).
 */
import type { DocumentMeta, ExtractionRecord, Status } from "../schema/types.ts";

export interface YearColumn {
  year: number;
  source: "bezne" | "minule";
  status: Status | null;
  meta: DocumentMeta | null;
  values: Map<string, number>;
  /** Byl ve výkazu vůbec nějaký řádek výsledovky / rozvahy? */
  hasPl: boolean;
}

export function buildYears(records: ExtractionRecord[]): YearColumn[] {
  const cols = new Map<number, YearColumn>();
  const usable = records.filter((r) => r.status !== "chyba_dokumentu" && r.rows.length);
  for (const rec of usable) {
    const values = new Map<string, number>();
    for (const row of rec.rows) if (row.current !== null) values.set(row.code, row.current);
    cols.set(rec.year, {
      year: rec.year,
      source: "bezne",
      status: rec.status,
      meta: rec.meta,
      values,
      hasPl: rec.rows.some((r) => r.statement.startsWith("vzz")),
    });
  }
  for (const rec of usable) {
    const y = rec.year - 1;
    if (cols.has(y)) continue;
    const values = new Map<string, number>();
    for (const row of rec.rows) if (row.previous !== null) values.set(row.code, row.previous);
    if (!values.size) continue;
    cols.set(y, {
      year: y,
      source: "minule",
      status: rec.status,
      meta: rec.meta,
      values,
      hasPl: rec.rows.some((r) => r.statement.startsWith("vzz") && r.previous !== null),
    });
  }
  return [...cols.values()].sort((a, b) => a.year - b.year);
}
