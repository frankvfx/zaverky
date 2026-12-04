/**
 * npm run tabulka -- <IČO> [--tis]
 * Vypíše výkazy firmy jako řádky × roky a uloží CSV do data/tabulky/<IČO>.csv.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildCompanyTable } from "../report/table.ts";
import { dirs, loadRecordsForIco } from "../lib/store.ts";
import { crossYearChecks } from "../validate/crossyear.ts";
import { parseArgs, die } from "./args.ts";

const { positional, flags } = parseArgs();
const ico = positional[0];
if (!ico) die("Použití: npm run tabulka -- <IČO> [--tis]");
const recs = loadRecordsForIco(ico);
if (!recs.length) die(`Pro IČO ${ico} nejsou žádné extrakce v ${dirs.extrakce()}/${ico}/.`);
const name = recs.findLast((r) => r.meta?.company_name)?.meta?.company_name ?? "";
const t = buildCompanyTable(recs, { thousands: !!flags.tis });
console.log(`${name} (IČO ${ico})\n`);
console.log(t.text);
const review = recs.filter((r) => r.status === "k_revizi");
if (review.length) console.log(`\nPOZOR: závěrky ${review.map((r) => r.year).join(", ")} jsou ve stavu K REVIZI – čísla neprošla kontrolami.`);
const cross = crossYearChecks(recs);
if (cross.length) console.log(`Křížová kontrola mezi roky: ${cross.length} neshod (podrobnosti: npm run validate -- ${ico}).`);
mkdirSync(dirs.tabulky(), { recursive: true });
const out = join(dirs.tabulky(), `${ico}.csv`);
writeFileSync(out, t.csv);
console.log(`\nCSV uloženo do ${out}`);
