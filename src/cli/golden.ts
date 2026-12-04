/**
 * npm run golden -- <IČO> <rok> [--prepsat]
 * Vytvoří data/golden/<IČO>_<rok>.csv předvyplněné extrakcí k ruční kontrole.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { goldenTemplate } from "../report/golden.ts";
import { dirs, readRecord, recordPath } from "../lib/store.ts";
import { parseArgs, die } from "./args.ts";

const { positional, flags } = parseArgs();
const [ico, yearS] = positional;
if (!ico || !yearS) die("Použití: npm run golden -- <IČO> <rok>");
const p = recordPath(ico, Number(yearS));
if (!existsSync(p)) die(`Extrakce ${p} neexistuje.`);
const out = join(dirs.golden(), `${ico}_${yearS}.csv`);
if (existsSync(out) && !flags.prepsat) die(`${out} už existuje (možná s vašimi opravami). Přepsat jde s --prepsat.`);
mkdirSync(dirs.golden(), { recursive: true });
writeFileSync(out, goldenTemplate(readRecord(p)));
console.log(`Uloženo ${out}.`);
console.log("Otevřete v Excelu, porovnejte se zdrojovým PDF a opravte sloupce bezne/minule (v jednotce dokumentu).");
console.log("Prázdná buňka = řádek není v dokumentu vyplněný. Chybějící řádky doplňte, přebývající vymažte.");
