/**
 * Golden set (krok 5). Šablona CSV se předvyplní extrakcí; uživatel ji
 * zkontroluje proti PDF a opraví. Hodnoty jsou v jednotce dokumentu.
 *
 * Sloupce: kod;oznaceni;nazev;jednotka;bezne;minule;strana;zkontrolovano
 * Prázdná buňka = řádek v dokumentu není vyplněný.
 */
import { LINES, LINE_BY_CODE } from "../schema/radky.ts";
import { UNIT_MULTIPLIER, type ExtractionRecord, type Unit } from "../schema/types.ts";
import { parseCsv, parseCzNumber, toCsv } from "../lib/format.ts";

export const GOLDEN_HEADER = ["kod", "oznaceni", "nazev", "jednotka", "bezne", "minule", "strana", "poznamka"];

export function goldenTemplate(rec: ExtractionRecord): string {
  if (!rec.meta) throw new Error("Záznam nemá metadata – nejde předvyplnit.");
  const unit = rec.meta.unit;
  const rows = new Map(rec.rows.map((r) => [r.code, r]));
  const vzz = rec.meta.pl_classification === "ucelove" ? "vzz_ucelove" : rec.meta.pl_classification === "druhove" ? "vzz_druhove" : null;
  const statements = new Set<string>(["aktiva", "pasiva", ...(vzz ? [vzz] : [])]);
  const abridged = rec.meta.scope === "zkraceny";
  const lines = LINES.filter((l) => statements.has(l.statement) && (!abridged || l.abridged || rows.has(l.code)));
  // i řádky, které extrakce vrátila mimo očekávané výkazy
  for (const r of rec.rows) if (!lines.some((l) => l.code === r.code)) lines.push(LINE_BY_CODE.get(r.code)!);
  const out: (string | number | null)[][] = [GOLDEN_HEADER];
  for (const l of lines) {
    const r = rows.get(l.code);
    out.push([l.code, l.label, l.name, unitText(unit), r?.original.current ?? null, r?.original.previous ?? null, r?.page ?? null, ""]);
  }
  return toCsv(out);
}

function unitText(u: Unit): string {
  return u === "Kc" ? "Kč" : u === "tis_Kc" ? "tis. Kč" : "mil. Kč";
}

function parseUnit(s: string): Unit {
  const t = s.trim().toLowerCase().replace(/\s/g, "");
  if (t === "kč" || t === "kc") return "Kc";
  if (t.startsWith("tis")) return "tis_Kc";
  if (t.startsWith("mil")) return "mil_Kc";
  throw new Error(`Neznámá jednotka „${s}“ (povoleno: Kč, tis. Kč, mil. Kč).`);
}

export interface GoldenRow {
  code: string;
  current: number | null; // celé Kč
  previous: number | null;
}

export function parseGolden(text: string, fileName = "golden"): GoldenRow[] {
  const rows = parseCsv(text);
  const header = rows.shift()?.map((h) => h.trim().toLowerCase());
  if (!header) throw new Error(`${fileName}: prázdný soubor`);
  const idx = (n: string) => {
    const i = header.indexOf(n);
    if (i < 0) throw new Error(`${fileName}: chybí sloupec „${n}“`);
    return i;
  };
  const [iK, iJ, iB, iM] = [idx("kod"), idx("jednotka"), idx("bezne"), idx("minule")];
  return rows.map((r, n) => {
    const code = (r[iK] ?? "").trim();
    if (!LINE_BY_CODE.has(code)) throw new Error(`${fileName}, řádek ${n + 2}: neznámý kód „${code}“`);
    const mult = UNIT_MULTIPLIER[parseUnit(r[iJ] ?? "")];
    const cur = parseCzNumber(r[iB]);
    const prev = parseCzNumber(r[iM]);
    return {
      code,
      current: cur === null ? null : Math.round(cur * mult),
      previous: prev === null ? null : Math.round(prev * mult),
    };
  });
}
