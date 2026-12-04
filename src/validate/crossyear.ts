/**
 * Křížová kontrola mezi roky (krok 4): sloupec „minulé období“ v závěrce
 * roku N má souhlasit se sloupcem „běžné období“ v závěrce roku N−1.
 * Neshody jsou varování (mohou vzniknout i oprávněně přepracováním).
 */
import { LINE_BY_CODE } from "../schema/radky.ts";
import { UNIT_MULTIPLIER, type CheckIssue, type ExtractionRecord } from "../schema/types.ts";
import { fmtInt } from "../lib/format.ts";

export interface CrossYearIssue extends CheckIssue {
  year: number;
  prevYear: number;
}

export function crossYearChecks(records: ExtractionRecord[]): CrossYearIssue[] {
  const byYear = new Map(records.filter((r) => r.meta && r.rows.length).map((r) => [r.year, r]));
  const out: CrossYearIssue[] = [];
  for (const rec of byYear.values()) {
    const prev = byYear.get(rec.year - 1);
    if (!prev || !rec.meta || !prev.meta) continue;
    const tol = 2 * Math.max(UNIT_MULTIPLIER[rec.meta.unit], UNIT_MULTIPLIER[prev.meta.unit]);
    const prevRows = new Map(prev.rows.map((r) => [r.code, r]));
    for (const row of rec.rows) {
      const p = prevRows.get(row.code);
      if (!p || row.previous === null || p.current === null) continue;
      if (Math.abs(row.previous - p.current) <= tol) continue;
      const def = LINE_BY_CODE.get(row.code);
      out.push({
        code: "MEZIROCNI_NESHODA",
        severity: "varovani",
        year: rec.year,
        prevYear: prev.year,
        message: `${def?.label ?? ""} ${def?.name ?? row.code}: minulé období v závěrce ${rec.year} je ${fmtInt(row.previous)}, běžné období v závěrce ${prev.year} je ${fmtInt(p.current)} (rozdíl ${fmtInt(row.previous - p.current)}).`,
        rows: [row.code],
        expected: p.current,
        actual: row.previous,
        diff: row.previous - p.current,
        pages: [row.page],
      });
    }
  }
  return out.sort((a, b) => a.year - b.year);
}
