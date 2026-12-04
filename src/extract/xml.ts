// Datový soubor účetní závěrky z daňového portálu (UZ-…xml, verze 06.xx)
// → stejný tvar jako výstup Clauda. Čísla řádků podle formuláře EPO.
import { LINES } from "../schema/radky";
import type { CheckIssue, DocumentMeta, ExtractedRow, ExtractionOutput, Unit } from "../schema/types";

const byStatement = (st: string) => LINES.filter((l) => l.statement === st).map((l) => l.code);
const AKT = byStatement("aktiva");
const PAS = byStatement("pasiva");
const VZZ = byStatement("vzz_druhove");

// Formulář EPO nemá skupinu C.II.3 (časové rozlišení v pohledávkách, náš řádek 68–71).
function aktivaCode(r: number): string | null {
  if (r >= 1 && r <= 67) return AKT[r - 1];
  if (r >= 68 && r <= 77) return AKT[r + 3];
  return null;
}
// Formulář EPO má navíc A.IV.3 Jiný výsledek hospodaření minulých let (řádek 21)
// a nemá skupinu C.III (časové rozlišení v závazcích, náš řádek 63–65).
function pasivaCode(r: number): string | null {
  if (r >= 1 && r <= 20) return PAS[r - 1];
  if (r >= 22 && r <= 63) return PAS[r - 2];
  if (r >= 64 && r <= 66) return PAS[r + 1];
  return null;
}
function vzzCode(r: number): string | null {
  return r >= 1 && r <= VZZ.length ? VZZ[r - 1] : null;
}

const attrs = (s: string) => Object.fromEntries([...s.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const n = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));
const isoDate = (d: string | undefined) => {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(d ?? "");
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
};

export function parseUzXml(xml: string, ico: string): { output: ExtractionOutput; issues: CheckIssue[] } {
  const issues: CheckIssue[] = [];
  const d = attrs(/<VetaD ([^>]*)\/?>/.exec(xml)?.[1] ?? "");
  const tags = new Set([...xml.matchAll(/<(Veta\w+)/g)].map((m) => m[1]));
  for (const t of tags) if (!["VetaD", "VetaUA", "VetaUD", "VetaUB"].includes(t)) {
    issues.push({ code: "XML_NEZNAMA_VETA", severity: "chyba", message: `Datový soubor obsahuje větu ${t}, kterou zatím neumíme načíst (např. výsledovka v účelovém členění).`, rows: [] });
  }
  const unit: Unit | null = d.uz_rad === "T" ? "tis_Kc" : d.uz_rad === "K" || d.uz_rad === "J" ? "Kc" : d.uz_rad === "M" ? "mil_Kc" : null;
  if (!unit) throw new Error(`Neznámá jednotka v datovém souboru (uz_rad="${d.uz_rad}").`);
  if (d.uv_mena && d.uv_mena !== "CZK") throw new Error(`Závěrka je v měně ${d.uv_mena}, ne v CZK.`);
  const rows: ExtractedRow[] = [];
  const add = (st: ExtractedRow["statement"], code: string | null, r: number, cur: number | null, prev: number | null, gross: number | null = null, adj: number | null = null) => {
    if (!code) {
      issues.push({ code: "XML_NEZNAMY_RADEK", severity: "varovani", message: `Řádek ${r} (${st}) z datového souboru nemá odpovídající kód v číselníku; hodnota ${cur ?? "–"} vynechána.`, rows: [] });
      return;
    }
    rows.push({ statement: st, code, label_in_doc: `ř. ${r}`, current_gross: gross, current_adj: adj, current: cur, previous: prev, page: 0 });
  };
  for (const m of xml.matchAll(/<VetaUA ([^>]*)\/?>/g)) {
    const a = attrs(m[1]); const r = Number(a.c_radku);
    add("aktiva", aktivaCode(r), r, n(a.kc_netto), n(a.kc_netto_min), n(a.kc_brutto), n(a.kc_korekce));
  }
  for (const m of xml.matchAll(/<VetaUD ([^>]*)\/?>/g)) {
    const a = attrs(m[1]); const r = Number(a.c_radku);
    add("pasiva", pasivaCode(r), r, n(a.kc_sled), n(a.kc_min));
  }
  for (const m of xml.matchAll(/<VetaUB ([^>]*)\/?>/g)) {
    const a = attrs(m[1]); const r = Number(a.c_radku);
    add("vzz", vzzCode(r), r, n(a.kc_sled), n(a.kc_min));
  }
  const rozsah = d.uv_rozsah_rozv ?? d.uv_rozsah;
  const meta: DocumentMeta = {
    is_financial_statement: true,
    ico,
    company_name: null,
    balance_sheet_date: isoDate(d.d_uv),
    period_from: isoDate(d.zdobd_od),
    period_to: isoDate(d.d_uv),
    unit,
    scope: rozsah === "Z" ? "zkraceny" : "plny",
    pl_classification: tags.has("VetaUB") ? "druhove" : "chybi",
    legislation: d.uv_vyhl === "500" ? "od_2016" : "nelze_urcit",
    consolidated: false,
    audit_report_attached: false,
    audit_opinion: "neni",
    avg_employees: null,
    pages_balance_sheet: [],
    pages_profit_loss: [],
    notes: `Čísla převzata z datového souboru daňového portálu (verze ${/verze="([^"]*)"/.exec(xml)?.[1] ?? "?"}). Audit a počet zaměstnanců datový soubor neobsahuje.`,
  };
  return { output: { meta, rows }, issues };
}
