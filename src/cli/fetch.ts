/**
 * npm run fetch -- <IČO>   (krok 1b – rozpracováno)
 * Hotovo: základní údaje z ARES (šetrně, s cache).
 * Zbývá: Sbírka listin na or.justice.cz. Podle zadání se struktura stránek
 * nejdřív prozkoumá na HTML jedné firmy; URL se neodhadují.
 */
import { aresSubject } from "../fetch/ares.ts";
import { loadEnv } from "../lib/store.ts";
import { fmtDate } from "../lib/format.ts";
import { parseArgs, die } from "./args.ts";

loadEnv();
const { positional } = parseArgs();
const ico = positional[0];
if (!ico) die("Použití: npm run fetch -- <IČO>");
const s = await aresSubject(ico);
console.log(`${s.obchodniJmeno} (IČO ${s.ico})`);
console.log(`Právní forma: ${s.pravniForma ?? "–"}, vznik: ${fmtDate(s.datumVzniku)}`);
console.log(`Sídlo: ${s.sidlo ?? "–"}`);
console.log(`CZ-NACE: ${s.czNace.join(", ") || "–"}`);
console.log("\nStahování listin ze Sbírky listin (or.justice.cz) zatím není hotové – přijde po ověření kroků 1–6.");
console.log(`Zatím stáhněte PDF ručně do data/vzorky/${ico}_<rok>.pdf.`);
