/**
 * npm run extract -- [soubor.pdf | složka] [--force] [--model <id>] [--bez-opakovani] [--vystup <složka>]
 * Bez argumentu zpracuje celou složku data/vzorky/.
 */
import { existsSync, statSync } from "node:fs";
import { extractFile } from "../extract/pipeline.ts";
import { dirs, listPdfs, loadEnv, parseSampleName } from "../lib/store.ts";
import { fmtUsd, fmtInt } from "../lib/format.ts";
import { parseArgs, die } from "./args.ts";
import { MODELS } from "../lib/cost.ts";

loadEnv();
const { positional, flags } = parseArgs(undefined, ["model", "vystup"]);
const target = positional[0] ?? dirs.vzorky();
if (!existsSync(target)) die(`Cesta ${target} neexistuje. PDF patří do ${dirs.vzorky()}/ jako <IČO>_<rok>.pdf.`);
const files = statSync(target).isDirectory() ? listPdfs(target) : [target];
if (!files.length) die(`Ve složce ${target} nejsou žádná PDF.`);

const bad = files.filter((f) => !parseSampleName(f));
if (bad.length) {
  console.warn(`Pozor: ${bad.length} souborů neodpovídá pojmenování <IČO>_<rok>.pdf; IČO a rok se vezmou z dokumentu:`);
  for (const b of bad) console.warn(`  ${b}`);
}

const STATUS_TXT = { ok: "OK", ok_po_opakovani: "OK po opakování", k_revizi: "K REVIZI", chyba_dokumentu: "NENÍ ZÁVĚRKA" } as const;

let cost = 0;
let tokIn = 0;
let tokOut = 0;
const counts: Record<string, number> = {};
const firstModel = typeof flags.model === "string" ? flags.model : MODELS.extract;
console.log(`Extrakce ${files.length} souborů (model ${firstModel}${flags["bez-opakovani"] ? ", bez opakování" : `, při selhání ${MODELS.retry}`}).\n`);

for (const [i, f] of files.entries()) {
  console.log(`[${i + 1}/${files.length}] ${f}`);
  try {
    const res = await extractFile(f, {
      force: !!flags.force,
      firstModel,
      retryModel: flags["bez-opakovani"] ? null : MODELS.retry,
      outRoot: typeof flags.vystup === "string" ? flags.vystup : undefined,
      log: (m) => console.log(m),
    });
    const r = res.record;
    counts[r.status] = (counts[r.status] ?? 0) + 1;
    if (res.skipped) {
      console.log(`  přeskočeno (stejný soubor už je vytěžený: ${res.path}, stav ${STATUS_TXT[r.status]})`);
      continue;
    }
    cost += r.totals.cost_usd;
    tokIn += r.totals.input_tokens;
    tokOut += r.totals.output_tokens;
    const errs = r.issues.filter((x) => x.severity === "chyba");
    const warns = r.issues.filter((x) => x.severity === "varovani");
    console.log(`  → ${STATUS_TXT[r.status]} | ${r.rows.length} řádků | ${fmtInt(r.totals.input_tokens)} + ${fmtInt(r.totals.output_tokens)} tokenů | ${fmtUsd(r.totals.cost_usd)} | ${res.path}`);
    for (const e of errs) console.log(`    ✗ [${e.code}] ${e.message}`);
    for (const w of warns) console.log(`    ! [${w.code}] ${w.message}`);
    if (r.attempts.some((a) => a.fallback_used)) console.log("    ! Část odpovědi obsloužil záložní model (odmítnutí bezpečnostním filtrem).");
  } catch (e) {
    console.error(`  ✗ ${(e as Error).message}`);
    if ((e as Error).message.includes("ANTHROPIC_API_KEY")) process.exit(1);
    counts.vyjimka = (counts.vyjimka ?? 0) + 1;
  }
}

console.log("\nSouhrn:");
for (const [k, v] of Object.entries(counts)) console.log(`  ${STATUS_TXT[k as keyof typeof STATUS_TXT] ?? k}: ${v}`);
console.log(`  Tokeny tohoto běhu: ${fmtInt(tokIn)} vstup + ${fmtInt(tokOut)} výstup`);
console.log(`  Cena tohoto běhu: ${fmtUsd(cost)}`);
