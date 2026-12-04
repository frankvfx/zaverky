import { LINES, type Statement } from "../schema/radky.ts";
import type { ExtractionRecord } from "../schema/types.ts";
import { fmtInt, fmtPct, fmtRatio, renderTable, toCsv } from "../lib/format.ts";
import { buildYears } from "./years.ts";
import { INDICATORS, computeIndicators } from "./indicators.ts";

const SECTION: Record<Statement, string> = {
  aktiva: "ROZVAHA – AKTIVA (netto)",
  pasiva: "ROZVAHA – PASIVA",
  vzz_druhove: "VÝKAZ ZISKU A ZTRÁTY – druhové členění",
  vzz_ucelove: "VÝKAZ ZISKU A ZTRÁTY – účelové členění",
};

const STATUS_TXT: Record<string, string> = {
  ok: "ok",
  ok_po_opakovani: "ok (2. pokus)",
  k_revizi: "K REVIZI",
  chyba_dokumentu: "není závěrka",
};

export interface TableOutput {
  text: string;
  csv: string;
  years: number[];
}

export function buildCompanyTable(records: ExtractionRecord[], opts: { thousands?: boolean } = {}): TableOutput {
  const cols = buildYears(records);
  const div = opts.thousands ? 1000 : 1;
  const fmtVal = (v: number | null | undefined) => (v === undefined || v === null ? "–" : fmtInt(v / div));
  const header = [
    opts.thousands ? "Řádek (tis. Kč)" : "Řádek (Kč)",
    ...cols.map((c) => `${c.year}${c.source === "minule" ? "*" : ""}`),
  ];
  const statusRow = ["Stav extrakce", ...cols.map((c) => (c.source === "minule" ? "z min. období" : STATUS_TXT[c.status ?? ""] ?? "–"))];
  const unitRow = ["Rozsah / jednotka v dokumentu", ...cols.map((c) => (c.meta ? `${c.meta.scope} / ${c.meta.unit.replace("_", ". ").replace("Kc", "Kč")}` : "–"))];

  const textRows: string[][] = [header, statusRow, unitRow];
  const csvRows: (string | number | null)[][] = [["kod", "oznaceni", "nazev", ...cols.map((c) => `${c.year}${c.source === "minule" ? "*" : ""}`)]];

  for (const st of ["aktiva", "pasiva", "vzz_druhove", "vzz_ucelove"] as Statement[]) {
    const lines = LINES.filter((l) => l.statement === st && cols.some((c) => c.values.has(l.code)));
    if (!lines.length) continue;
    textRows.push([""], [SECTION[st]]);
    for (const l of lines) {
      const depth = l.label.split(".").filter(Boolean).length - 1;
      const indent = /^\*+$/.test(l.label) || l.code.endsWith("_TOTAL") ? "" : "  ".repeat(Math.max(0, depth));
      const name = `${indent}${l.label ? l.label + " " : ""}${l.name}`;
      textRows.push([name.length > 70 ? name.slice(0, 69) + "…" : name, ...cols.map((c) => fmtVal(c.values.get(l.code)))]);
      csvRows.push([l.code, l.label, l.name, ...cols.map((c) => c.values.get(l.code) ?? null)]);
    }
  }

  const ind = computeIndicators(cols);
  textRows.push([""], ["UKAZATELE"]);
  csvRows.push([]);
  for (const d of INDICATORS) {
    const vals = cols.map((c) => ind.get(c.year)?.[d.id] ?? null);
    const f = (v: number | null) => (d.kind === "pct" ? fmtPct(v) : d.kind === "ratio" ? fmtRatio(v) : fmtVal(v));
    textRows.push([d.name, ...vals.map(f)]);
    csvRows.push([`ukazatel:${d.id}`, "", d.name + (d.note ? ` (${d.note})` : ""), ...vals.map((v) => (v === null ? null : d.kind === "czk" ? Math.round(v) : Number(v.toFixed(6))))]);
  }

  const notes = [
    "",
    "* rok bez vlastní závěrky, hodnoty ze sloupce minulého období následující závěrky.",
    "EBITDA je jen přiblížení: úpravy hodnot v provozní oblasti obsahují vedle odpisů i opravné položky.",
    "Čistý dluh: v plném rozsahu nevyplněný řádek úvěrů = 0; ve zkráceném rozsahu, kde úvěry nejsou vidět, je „–“.",
    "„–“ = vstup chybí (ukazatel se nepočítá jako 0).",
  ];
  return { text: renderTable(textRows) + "\n" + notes.join("\n"), csv: toCsv(csvRows), years: cols.map((c) => c.year) };
}
