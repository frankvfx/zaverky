import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { LINES, LINE_BY_CODE } from "../schema/radky";
import type { CheckIssue } from "../schema/types";
import { fmtInt } from "../lib/format";

// Relativně k pracovnímu adresáři (kořen repa) – funguje v CLI i na Vercelu
// (next.config.ts přidává prompty do balíčku funkce přes outputFileTracingIncludes).
const PROMPT_DIR = join(process.cwd(), "src", "extract", "prompts");

export function latestPromptVersion(): string {
  const versions = readdirSync(PROMPT_DIR)
    .map((f) => /^v(\d+)\.md$/.exec(f))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
  if (!versions.length) throw new Error(`Ve složce ${PROMPT_DIR} není žádný prompt vN.md`);
  return `v${versions.at(-1)}`;
}

export function ciselnikText(): string {
  return LINES.map((l) => `${l.code} | ${l.label || "-"} | ${l.name}`).join("\n");
}

export function loadSystemPrompt(version: string): string {
  const text = readFileSync(join(PROMPT_DIR, `${version}.md`), "utf8");
  return text.replace("{{CISELNIK}}", ciselnikText());
}

/** Doplněk promptu pro opakovaný pokus: seznam selhaných kontrol. */
export function retryInstructions(issues: CheckIssue[]): string {
  const errs = issues.filter((i) => i.severity === "chyba");
  const lines = errs.map((i) => {
    const rows = i.rows
      .map((c) => {
        const l = LINE_BY_CODE.get(c);
        return l ? `${l.label} ${l.name} (${c})` : c;
      })
      .join("; ");
    const pages = i.pages?.length ? `, strana ${[...new Set(i.pages)].join(", ")}` : "";
    const diff = i.diff !== undefined ? ` Rozdíl ${fmtInt(i.diff)} Kč.` : "";
    return `- ${i.message}${diff} Zkontroluj řádky: ${rows}${pages}.`;
  });
  return [
    "Předchozí extrakce tohoto dokumentu neprošla automatickými účetními kontrolami. Tyto rovnice nesedí:",
    ...lines,
    "",
    "Projdi dokument znovu a opiš **všechny** řádky od začátku (ne jen dotčené). Dotčené řádky zkontroluj obzvlášť pečlivě: správný sloupec, správný řádek, znaménko, jednotka, čitelnost číslic.",
    "Čísla nikdy neupravuj tak, aby rovnice „seděla“. Pokud dokument sám obsahuje chybu nebo nesoulad, opiš ho přesně a popiš to v `notes`.",
  ].join("\n");
}
