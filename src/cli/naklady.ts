/**
 * npm run naklady [-- --zdroj data/extrakce-opus]
 * Průměrná cena a tokeny na jednu závěrku podle modelu (z uložených extrakcí).
 */
import { loadAllRecords } from "../lib/store.ts";
import { fmtInt, fmtUsd, renderTable } from "../lib/format.ts";
import { parseArgs } from "./args.ts";

const { flags } = parseArgs(undefined, ["zdroj"]);

const recs = loadAllRecords(typeof flags.zdroj === "string" ? flags.zdroj : undefined);
if (!recs.length) {
  console.log("Žádné extrakce.");
  process.exit(0);
}
const per = new Map<string, { n: number; inp: number; out: number; usd: number }>();
for (const r of recs) {
  for (const a of r.attempts) {
    if (!a.usage.length) continue;
    const key = `${a.model} (pokus ${a.n})`;
    const s = per.get(key) ?? { n: 0, inp: 0, out: 0, usd: 0 };
    s.n++;
    for (const u of a.usage) {
      s.inp += u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens;
      s.out += u.output_tokens;
    }
    s.usd += a.cost_usd;
    per.set(key, s);
  }
}
const rows = [["Model", "Volání", "Ø vstup tok.", "Ø výstup tok.", "Ø cena", "Celkem"]];
for (const [k, s] of [...per.entries()].sort()) {
  rows.push([k, String(s.n), fmtInt(s.inp / s.n), fmtInt(s.out / s.n), fmtUsd(s.usd / s.n), fmtUsd(s.usd)]);
}
console.log(renderTable(rows));
const total = recs.reduce((s, r) => s + r.totals.cost_usd, 0);
console.log(`\nZávěrek: ${recs.length}, celkem ${fmtUsd(total)}, Ø na závěrku vč. opakování ${fmtUsd(total / recs.length)}`);
const retried = recs.filter((r) => r.attempts.length > 1).length;
console.log(`Opakovaných extrakcí: ${retried} z ${recs.length}`);
console.log("Pro srovnání Sonnet × Opus na stejných souborech: npm run extract -- --model claude-opus-5-5 --bez-opakovani --vystup data/extrakce-opus");
