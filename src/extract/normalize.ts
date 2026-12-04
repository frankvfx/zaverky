import { LINE_BY_CODE } from "../schema/radky.ts";
import { UNIT_MULTIPLIER, type CheckIssue, type ExtractionOutput, type NormRow } from "../schema/types.ts";

function toKc(v: number | null, mult: number): number | null {
  if (v === null || v === undefined) return null;
  // celé Kč jako integer; desetinná místa (haléře) se zaokrouhlí
  return Math.round(v * mult);
}

/**
 * Převede výstup Clauda na řádky v celých Kč. Nic neopravuje: jen přepočte
 * jednotku a zachová původní hodnoty. Strukturální problémy vrací jako chyby.
 */
export function normalize(out: ExtractionOutput): { rows: NormRow[]; issues: CheckIssue[] } {
  const mult = UNIT_MULTIPLIER[out.meta.unit];
  const issues: CheckIssue[] = [];
  const rows: NormRow[] = [];
  const seen = new Map<string, NormRow>();

  for (const r of out.rows) {
    const def = LINE_BY_CODE.get(r.code);
    if (!def) {
      issues.push({ code: "NEZNAMY_KOD", severity: "chyba", message: `Neznámý kód řádku ${r.code}.`, rows: [r.code], pages: [r.page] });
      continue;
    }
    const expected = def.statement.startsWith("vzz") ? "vzz" : def.statement;
    if (r.statement !== expected) {
      issues.push({
        code: "VYKAZ_NESEDI",
        severity: "chyba",
        message: `Řádek ${def.label} ${def.name} je označený jako ${r.statement}, ale kód patří do ${expected}.`,
        rows: [r.code],
        pages: [r.page],
      });
    }
    const n: NormRow = {
      code: r.code,
      statement: def.statement,
      label_in_doc: r.label_in_doc,
      page: r.page,
      current_gross: toKc(r.current_gross, mult),
      current_adj: toKc(r.current_adj, mult),
      current: toKc(r.current, mult),
      previous: toKc(r.previous, mult),
      original: {
        unit: out.meta.unit,
        current_gross: r.current_gross,
        current_adj: r.current_adj,
        current: r.current,
        previous: r.previous,
      },
    };
    const prev = seen.get(r.code);
    if (prev) {
      const same = prev.current === n.current && prev.previous === n.previous;
      issues.push({
        code: "DUPLICITNI_RADEK",
        severity: same ? "varovani" : "chyba",
        message: same
          ? `Řádek ${def.label} ${def.name} je ve výstupu dvakrát se stejnými hodnotami; použit první výskyt.`
          : `Řádek ${def.label} ${def.name} je ve výstupu dvakrát s různými hodnotami.`,
        rows: [r.code],
        pages: [prev.page, r.page],
      });
      continue;
    }
    seen.set(r.code, n);
    rows.push(n);
  }
  return { rows, issues };
}
