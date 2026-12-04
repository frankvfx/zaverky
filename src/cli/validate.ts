/**
 * npm run validate -- [IČO] [--uloz]
 * Znovu spustí kontroly nad uloženými extrakcemi (bez volání API) a křížovou
 * kontrolu mezi roky. S --uloz zapíše nové výsledky kontrol do záznamů
 * (stav se přepočítá jen mezi ok/k_revizi, model se znovu nevolá).
 */
import { normalize } from "../extract/normalize.ts";
import { runChecks, hasErrors } from "../validate/checks.ts";
import { crossYearChecks } from "../validate/crossyear.ts";
import { listIcos, loadRecordsForIco, recordPath, writeJsonAtomic } from "../lib/store.ts";
import { parseArgs } from "./args.ts";

const { positional, flags } = parseArgs();
const icos = positional.length ? positional : listIcos();
if (!icos.length) {
  console.log("Žádné extrakce v data/extrakce/. Nejdřív spusťte npm run extract.");
  process.exit(0);
}
let errors = 0;
let warnings = 0;
for (const ico of icos) {
  const recs = loadRecordsForIco(ico);
  if (!recs.length) {
    console.log(`${ico}: žádné extrakce`);
    continue;
  }
  console.log(`\n=== ${ico} ${recs[0]?.meta?.company_name ?? ""} ===`);
  for (const rec of recs) {
    const attempt = rec.attempts.find((a) => a.n === rec.final_attempt);
    if (!rec.meta || !attempt?.output) {
      console.log(`${rec.year}: ${rec.status} (bez dat)`);
      continue;
    }
    const norm = normalize(attempt.output);
    const kept = rec.issues.filter((i) => ["ICO_NESEDI", "ROK_NESEDI"].includes(i.code));
    const issues = [...norm.issues, ...runChecks(rec.meta, norm.rows), ...kept];
    const errs = issues.filter((i) => i.severity === "chyba");
    const warns = issues.filter((i) => i.severity === "varovani");
    errors += errs.length;
    warnings += warns.length;
    console.log(`${rec.year}: stav ${rec.status}, chyb ${errs.length}, varování ${warns.length}`);
    for (const e of errs) console.log(`  ✗ [${e.code}] ${e.message}`);
    for (const w of warns) console.log(`  ! [${w.code}] ${w.message}`);
    if (flags.uloz && rec.status !== "chyba_dokumentu") {
      rec.issues = issues;
      rec.rows = norm.rows;
      if (hasErrors(issues)) rec.status = "k_revizi";
      else if (rec.status === "k_revizi") rec.status = rec.final_attempt === 1 ? "ok" : "ok_po_opakovani";
      writeJsonAtomic(recordPath(rec.ico, rec.year), rec);
    }
  }
  const cross = crossYearChecks(recs);
  if (cross.length) {
    console.log("Křížová kontrola mezi roky (varování):");
    for (const c of cross) console.log(`  ! ${c.year} vs ${c.prevYear}: ${c.message}`);
  } else if (recs.length > 1) {
    console.log("Křížová kontrola mezi roky: bez neshod.");
  }
  warnings += cross.length;
}
console.log(`\nCelkem chyb: ${errors}, varování: ${warnings}`);
