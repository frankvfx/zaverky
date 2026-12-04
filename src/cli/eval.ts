/**
 * npm run eval [-- --detail]
 * Porovná všechny extrakce s golden setem v data/golden/ a vypíše přesnost
 * a tiché chyby.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseGolden } from "../report/golden.ts";
import { compare, summarize, type Comparison } from "../report/eval.ts";
import { dirs, readRecord, recordPath } from "../lib/store.ts";
import { fmtInt, fmtPct, renderTable } from "../lib/format.ts";
import { LINE_BY_CODE } from "../schema/radky.ts";
import { parseArgs } from "./args.ts";

const { flags } = parseArgs();
const gdir = dirs.golden();
const files = existsSync(gdir) ? readdirSync(gdir).filter((f) => /^\d{8}_\d{4}\.csv$/.test(f)).sort() : [];
if (!files.length) {
  console.log(`V ${gdir}/ není žádný golden soubor. Vytvořte ho: npm run golden -- <IČO> <rok>`);
  process.exit(0);
}

const all: Comparison[] = [];
const table: string[][] = [["Závěrka", "Stav", "Hodnot", "Přesnost", "Klíčové", "Tiché chyby"]];
for (const f of files) {
  const [ico, y] = f.replace(".csv", "").split("_") as [string, string];
  const rp = recordPath(ico, Number(y));
  if (!existsSync(rp)) {
    console.log(`! ${f}: chybí extrakce ${rp}`);
    continue;
  }
  const rec = readRecord(rp);
  const cs = compare(rec, parseGolden(readFileSync(join(gdir, f), "utf8"), f));
  all.push(...cs);
  const s = summarize(cs);
  table.push([`${ico} ${y}`, rec.status, String(s.total), fmtPct(s.accuracy), fmtPct(s.keyAccuracy), String(s.silent)]);
}
const s = summarize(all);
table.push(["CELKEM", "", String(s.total), fmtPct(s.accuracy), fmtPct(s.keyAccuracy), String(s.silent)]);
console.log(renderTable(table, 2));
console.log(`\nPřesnost po řádcích (přesná shoda v celých Kč): ${fmtPct(s.accuracy)} (${s.correct}/${s.total})`);
console.log(`Přesnost u klíčových řádků: ${fmtPct(s.keyAccuracy)} (${s.keyCorrect}/${s.keyTotal})  – cíl ≥ 99 %`);
console.log(`Chybné: ${s.byOutcome.chybne}, chybějící: ${s.byOutcome.chybi}, přebývající: ${s.byOutcome.navic}`);
console.log(`TICHÉ CHYBY (kontroly je nezachytily): ${s.silent}  – cíl 0`);

const bad = all.filter((c) => c.outcome !== "shoda");
const show = flags.detail ? bad : bad.filter((c) => c.silent);
if (show.length) {
  console.log(flags.detail ? "\nVšechny neshody:" : "\nTiché chyby:");
  for (const c of show) {
    const l = LINE_BY_CODE.get(c.code);
    const tag = c.silent ? "TICHÁ" : c.flagged ? "zachycená" : "v záznamu k revizi";
    console.log(`  ${c.ico} ${c.year} ${c.period.padEnd(6)} ${l?.label ?? ""} ${l?.name ?? c.code}: golden ${fmtInt(c.golden)}, extrakce ${fmtInt(c.extracted)} (${c.outcome}, ${tag})`);
  }
}
