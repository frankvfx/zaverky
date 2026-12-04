/**
 * Porovnání extrakcí s golden setem (krok 5).
 * Tichá chyba = špatné / chybějící / přebývající číslo v záznamu, který
 * automatické kontroly pustily (stav ok nebo ok_po_opakovani).
 */
import { LINE_BY_CODE } from "../schema/radky.ts";
import type { ExtractionRecord } from "../schema/types.ts";
import type { GoldenRow } from "./golden.ts";

export type Outcome = "shoda" | "chybne" | "chybi" | "navic";

export interface Comparison {
  ico: string;
  year: number;
  status: string;
  code: string;
  period: "bezne" | "minule";
  key: boolean;
  golden: number | null;
  extracted: number | null;
  outcome: Outcome;
  silent: boolean;
  /** Chyba je v řádku, na který kontrola v záznamu výslovně upozornila. */
  flagged: boolean;
}

export function compare(rec: ExtractionRecord, golden: GoldenRow[]): Comparison[] {
  const ex = new Map(rec.rows.map((r) => [r.code, r]));
  const flaggedCodes = new Set(rec.issues.filter((i) => i.severity === "chyba").flatMap((i) => i.rows));
  const passed = rec.status === "ok" || rec.status === "ok_po_opakovani";
  const out: Comparison[] = [];
  const goldenCodes = new Set(golden.map((g) => g.code));
  const items: { code: string; g: GoldenRow | undefined }[] = [
    ...golden.map((g) => ({ code: g.code, g })),
    ...rec.rows.filter((r) => !goldenCodes.has(r.code)).map((r) => ({ code: r.code, g: undefined })),
  ];
  for (const { code, g } of items) {
    for (const period of ["bezne", "minule"] as const) {
      const gv = g ? (period === "bezne" ? g.current : g.previous) : null;
      const row = ex.get(code);
      const xv = row ? (period === "bezne" ? row.current : row.previous) : null;
      if (gv === null && xv === null) continue;
      let outcome: Outcome;
      if (gv !== null && xv !== null) outcome = gv === xv ? "shoda" : "chybne";
      else if (gv !== null) outcome = "chybi";
      else outcome = "navic";
      out.push({
        ico: rec.ico,
        year: rec.year,
        status: rec.status,
        code,
        period,
        key: LINE_BY_CODE.get(code)?.key ?? false,
        golden: gv,
        extracted: xv,
        outcome,
        silent: outcome !== "shoda" && passed,
        flagged: outcome !== "shoda" && flaggedCodes.has(code),
      });
    }
  }
  return out;
}

export interface Summary {
  total: number;
  correct: number;
  accuracy: number | null;
  keyTotal: number;
  keyCorrect: number;
  keyAccuracy: number | null;
  silent: number;
  byOutcome: Record<Outcome, number>;
}

export function summarize(cs: Comparison[]): Summary {
  const key = cs.filter((c) => c.key);
  const byOutcome: Record<Outcome, number> = { shoda: 0, chybne: 0, chybi: 0, navic: 0 };
  for (const c of cs) byOutcome[c.outcome]++;
  const acc = (xs: Comparison[]) => (xs.length ? xs.filter((c) => c.outcome === "shoda").length / xs.length : null);
  return {
    total: cs.length,
    correct: byOutcome.shoda,
    accuracy: acc(cs),
    keyTotal: key.length,
    keyCorrect: key.filter((c) => c.outcome === "shoda").length,
    keyAccuracy: acc(key),
    silent: cs.filter((c) => c.silent).length,
    byOutcome,
  };
}
