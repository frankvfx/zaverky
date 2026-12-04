/**
 * Automatické účetní kontroly (krok 3). Čistý TypeScript, žádný model.
 * Kontroly nic neopravují: jen hlásí. Tolerance ±2 jednotky dokumentu.
 */
import { LINES, LINE_BY_CODE, childrenOf, C } from "../schema/radky.ts";
import { UNIT_MULTIPLIER, type CheckIssue, type DocumentMeta, type NormRow } from "../schema/types.ts";
import { fmtInt } from "../lib/format.ts";

type Period = "bezne" | "minule";
type Field = "current" | "previous" | "current_gross" | "current_adj";
const PERIODS: [Period, Field][] = [
  ["bezne", "current"],
  ["minule", "previous"],
];
const PERIOD_TXT: Record<Period, string> = { bezne: "běžné období", minule: "minulé období" };

/** Řádky, u kterých může být netto aktiv legitimně záporné. */
const NEGATIVE_ALLOWED = new Set(["A_B_II_3"]);

export class RowIndex {
  readonly byCode: Map<string, NormRow>;
  constructor(rows: NormRow[]) {
    this.byCode = new Map(rows.map((r) => [r.code, r]));
  }
  get(code: string, f: Field): number | null {
    return this.byCode.get(code)?.[f] ?? null;
  }
  has(code: string, f: Field): boolean {
    return this.get(code, f) !== null;
  }
  page(code: string): number | undefined {
    return this.byCode.get(code)?.page;
  }
  pages(codes: string[]): number[] {
    return [...new Set(codes.map((c) => this.page(c)).filter((p): p is number => p !== undefined))];
  }
}

function lbl(code: string): string {
  const l = LINE_BY_CODE.get(code);
  return l ? `${l.label} ${l.name}`.trim() : code;
}

export interface Term {
  code: string;
  sign: 1 | -1;
}

/**
 * Vyhodnotí vzorec. Chybějící složka = 0 (nevyplněný řádek), ale jen pokud
 * je vyplněná aspoň jedna složka; jinak vrací null (není co kontrolovat).
 */
export function evalTerms(ix: RowIndex, terms: Term[], f: Field): { value: number; present: string[] } | null {
  let sum = 0;
  const present: string[] = [];
  for (const t of terms) {
    const v = ix.get(t.code, f);
    if (v !== null) {
      sum += t.sign * v;
      present.push(t.code);
    }
  }
  return present.length ? { value: sum, present } : null;
}

const plus = (...codes: string[]): Term[] => codes.map((code) => ({ code, sign: 1 as const }));
const minus = (...codes: string[]): Term[] => codes.map((code) => ({ code, sign: -1 as const }));

/** Vzorce mezisoučtů VZZ podle přílohy 2 a 3 vyhlášky. */
export const VZZ_FORMULAS: Record<string, { target: string; terms: Term[]; name: string; check: string }[]> = {
  vzz_druhove: [
    {
      check: "PROVOZNI_VH",
      name: "Provozní výsledek = I + II + III − A − B − C − D − E − F",
      target: "VD_PROV",
      terms: [...plus("VD_RI", "VD_RII", "VD_RIII"), ...minus("VD_A", "VD_B", "VD_C", "VD_D", "VD_E", "VD_F")],
    },
    {
      check: "FINANCNI_VH",
      name: "Finanční výsledek = IV + V + VI + VII − G − H − I − J − K",
      target: "VD_FIN",
      terms: [...plus("VD_RIV", "VD_RV", "VD_RVI", "VD_RVII"), ...minus("VD_G", "VD_H", "VD_I", "VD_J", "VD_K")],
    },
    {
      check: "VH_PRED_ZDANENIM",
      name: "VH před zdaněním = provozní VH + finanční VH",
      target: "VD_PRED",
      terms: plus("VD_PROV", "VD_FIN"),
    },
    {
      check: "VH_PO_ZDANENI",
      name: "VH po zdanění = VH před zdaněním − daň z příjmů",
      target: "VD_PO",
      terms: [...plus("VD_PRED"), ...minus("VD_L")],
    },
    {
      check: "VH_ZA_OBDOBI",
      name: "VH za účetní období = VH po zdanění − převod podílu společníkům (M)",
      target: "VD_UO",
      terms: [...plus("VD_PO"), ...minus("VD_M")],
    },
    {
      check: "CISTY_OBRAT",
      name: "Čistý obrat = I + II + III + IV + V + VI + VII",
      target: "VD_OBRAT",
      terms: plus("VD_RI", "VD_RII", "VD_RIII", "VD_RIV", "VD_RV", "VD_RVI", "VD_RVII"),
    },
  ],
  vzz_ucelove: [
    {
      check: "HRUBY_ZISK",
      name: "Hrubý zisk = I − A",
      target: "VU_HRUBY",
      terms: [...plus("VU_RI"), ...minus("VU_A")],
    },
    {
      check: "PROVOZNI_VH",
      name: "Provozní výsledek = I − A − B − C + II − D",
      target: "VU_PROV",
      terms: [...plus("VU_RI", "VU_RII"), ...minus("VU_A", "VU_B", "VU_C", "VU_D")],
    },
    {
      check: "FINANCNI_VH",
      name: "Finanční výsledek = III + IV + V + VI − E − F − G − H − I",
      target: "VU_FIN",
      terms: [...plus("VU_RIII", "VU_RIV", "VU_RV", "VU_RVI"), ...minus("VU_E", "VU_F", "VU_G", "VU_H", "VU_I")],
    },
    {
      check: "VH_PRED_ZDANENIM",
      name: "VH před zdaněním = provozní VH + finanční VH",
      target: "VU_PRED",
      terms: plus("VU_PROV", "VU_FIN"),
    },
    {
      check: "VH_PO_ZDANENI",
      name: "VH po zdanění = VH před zdaněním − daň z příjmů",
      target: "VU_PO",
      terms: [...plus("VU_PRED"), ...minus("VU_J")],
    },
    {
      check: "VH_ZA_OBDOBI",
      name: "VH za účetní období = VH po zdanění − převod podílu společníkům (K)",
      target: "VU_UO",
      terms: [...plus("VU_PO"), ...minus("VU_K")],
    },
    {
      check: "CISTY_OBRAT",
      name: "Čistý obrat = I + II + III + IV + V + VI",
      target: "VU_OBRAT",
      terms: plus("VU_RI", "VU_RII", "VU_RIII", "VU_RIV", "VU_RV", "VU_RVI"),
    },
  ],
};

export function runChecks(meta: DocumentMeta, rows: NormRow[]): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const tol = 2 * UNIT_MULTIPLIER[meta.unit];
  const ix = new RowIndex(rows);

  const near = (a: number, b: number) => Math.abs(a - b) <= tol;

  // 0. Struktura dokumentu
  if (!rows.length) {
    issues.push({ code: "ZADNE_RADKY", severity: "chyba", message: "Extrakce nevrátila žádné řádky výkazů.", rows: [] });
    return issues;
  }
  for (const total of [C.AKTIVA, C.PASIVA]) {
    if (!ix.has(total, "current")) {
      issues.push({
        code: "CHYBI_CELKEM",
        severity: "chyba",
        message: `Chybí řádek ${lbl(total)} za běžné období.`,
        rows: [total],
      });
    }
  }
  const vzzStatements = new Set(rows.filter((r) => r.statement.startsWith("vzz")).map((r) => r.statement));
  if (vzzStatements.size > 1) {
    issues.push({
      code: "CLENENI_NESEDI",
      severity: "chyba",
      message: "Výsledovka obsahuje kódy druhového i účelového členění zároveň.",
      rows: rows.filter((r) => r.statement.startsWith("vzz")).map((r) => r.code),
    });
  }
  const vzzKind = [...vzzStatements][0];
  if (vzzKind) {
    const declared = meta.pl_classification === "druhove" ? "vzz_druhove" : meta.pl_classification === "ucelove" ? "vzz_ucelove" : null;
    if (declared !== vzzKind) {
      issues.push({
        code: "CLENENI_NESEDI",
        severity: "chyba",
        message: `Metadata uvádějí členění výsledovky „${meta.pl_classification}“, ale řádky odpovídají ${vzzKind === "vzz_druhove" ? "druhovému" : "účelovému"} členění.`,
        rows: [],
      });
    }
  } else if (meta.pl_classification !== "chybi") {
    issues.push({
      code: "CHYBI_VZZ",
      severity: "varovani",
      message: `Metadata uvádějí výsledovku (${meta.pl_classification}), ale extrakce nevrátila žádný její řádek.`,
      rows: [],
    });
  }

  // 1. Aktiva celkem = pasiva celkem
  for (const [period, f] of PERIODS) {
    const a = ix.get(C.AKTIVA, f);
    const p = ix.get(C.PASIVA, f);
    if (a !== null && p !== null && !near(a, p)) {
      issues.push({
        code: "BILANCNI_ROVNOST",
        severity: "chyba",
        message: `Aktiva celkem (${fmtInt(a)}) se nerovnají pasivům celkem (${fmtInt(p)}) – ${PERIOD_TXT[period]}.`,
        rows: [C.AKTIVA, C.PASIVA],
        period,
        expected: a,
        actual: p,
        diff: p - a,
        pages: ix.pages([C.AKTIVA, C.PASIVA]),
      });
    }
  }

  // 2. Součet podřízených řádků = nadřízený řádek
  const sumFields: [Period, Field, string][] = [
    ["bezne", "current", ""],
    ["minule", "previous", ""],
    ["bezne", "current_gross", " (brutto)"],
    ["bezne", "current_adj", " (korekce)"],
  ];
  for (const parent of LINES) {
    const kids = childrenOf(parent.code);
    if (!kids.length) continue;
    for (const [period, f, suffix] of sumFields) {
      if ((f === "current_gross" || f === "current_adj") && parent.statement !== "aktiva") continue;
      const pv = ix.get(parent.code, f);
      if (pv === null) continue;
      const r = evalTerms(ix, plus(...kids.map((k) => k.code)), f);
      if (!r) continue;
      if (!near(r.value, pv)) {
        issues.push({
          code: "SOUCET_RADKU",
          severity: "chyba",
          message: `Součet podřízených řádků ${lbl(parent.code)}${suffix} (${fmtInt(r.value)}) se nerovná řádku samotnému (${fmtInt(pv)}) – ${PERIOD_TXT[period]}.`,
          rows: [parent.code, ...r.present],
          period,
          expected: pv,
          actual: r.value,
          diff: r.value - pv,
          pages: ix.pages([parent.code, ...r.present]),
        });
      }
    }
  }

  // 3. Aktiva: netto = brutto − korekce
  let negativeAdjSeen = false;
  for (const row of rows) {
    if (row.statement !== "aktiva" || row.current_gross === null) continue;
    const adj = row.current_adj ?? 0;
    const net = row.current;
    if (net === null) {
      issues.push({
        code: "NETTO_CHYBI",
        severity: "varovani",
        message: `U řádku ${lbl(row.code)} je brutto, ale chybí netto běžného období.`,
        rows: [row.code],
        pages: [row.page],
      });
      continue;
    }
    if (near(row.current_gross - adj, net)) continue;
    // Některý software tiskne korekce se záporným znaménkem. Netto pak = brutto + korekce.
    if (adj < 0 && near(row.current_gross + adj, net)) {
      negativeAdjSeen = true;
      continue;
    }
    issues.push({
      code: "NETTO_BRUTTO",
      severity: "chyba",
      message: `${lbl(row.code)}: netto (${fmtInt(net)}) ≠ brutto (${fmtInt(row.current_gross)}) − korekce (${fmtInt(adj)}).`,
      rows: [row.code],
      period: "bezne",
      expected: row.current_gross - adj,
      actual: net,
      diff: net - (row.current_gross - adj),
      pages: [row.page],
    });
  }
  if (negativeAdjSeen) {
    issues.push({
      code: "KOREKCE_ZAPORNE",
      severity: "varovani",
      message: "Korekce jsou v dokumentu uvedené se záporným znaménkem (netto = brutto + korekce). Bilance sedí, jen jiná konvence.",
      rows: [],
    });
  }

  // 4. VH běžného období v pasivech = VH za účetní období ve výsledovce
  const uo = vzzKind === "vzz_ucelove" ? "VU_UO" : "VD_UO";
  for (const [period, f] of PERIODS) {
    const p = ix.get(C.VH_BEZNE, f);
    const v = ix.get(uo, f);
    if (p !== null && v !== null && !near(p, v)) {
      issues.push({
        code: "VH_ROZVAHA_VZZ",
        severity: "chyba",
        message: `Výsledek hospodaření běžného období v pasivech (${fmtInt(p)}) se nerovná výsledku za účetní období ve výsledovce (${fmtInt(v)}) – ${PERIOD_TXT[period]}.`,
        rows: [C.VH_BEZNE, uo],
        period,
        expected: v,
        actual: p,
        diff: p - v,
        pages: ix.pages([C.VH_BEZNE, uo]),
      });
    }
  }

  // 5. a 6. Vzorce výsledovky (provozní VH, finanční VH, před/po zdanění, čistý obrat)
  if (vzzKind) {
    for (const fm of VZZ_FORMULAS[vzzKind] ?? []) {
      for (const [period, f] of PERIODS) {
        const target = ix.get(fm.target, f);
        if (target === null) continue;
        const r = evalTerms(ix, fm.terms, f);
        if (!r) continue;
        if (near(r.value, target)) continue;

        // Aktivace (C) a změna stavu zásob (B) se mají uvádět se znaménkem. Pokud
        // vzorec sedí po otočení znaménka u kladné Aktivace, jde o konvenci dokumentu.
        if (fm.check === "PROVOZNI_VH" && vzzKind === "vzz_druhove") {
          const act = ix.get("VD_C", f);
          if (act !== null && act > 0 && near(r.value + 2 * act, target)) {
            issues.push({
              code: "AKTIVACE_ZNAMENKO",
              severity: "varovani",
              message: `Aktivace je v dokumentu kladná (${fmtInt(act)}); vyhláška ji uvádí se záporným znaménkem. Provozní VH sedí, pokud se aktivace odečítá od nákladů – ${PERIOD_TXT[period]}.`,
              rows: ["VD_C"],
              period,
              pages: ix.pages(["VD_C"]),
            });
            continue;
          }
        }
        // Čistý obrat: řada firem ho nevyplňuje správně; jde o informativní řádek.
        const severity = fm.check === "CISTY_OBRAT" ? "varovani" : "chyba";
        issues.push({
          code: fm.check,
          severity,
          message: `${fm.name}: vychází ${fmtInt(r.value)}, ve výkazu je ${fmtInt(target)} – ${PERIOD_TXT[period]}.`,
          rows: [fm.target, ...r.present],
          period,
          expected: target,
          actual: r.value,
          diff: r.value - target,
          pages: ix.pages([fm.target, ...r.present]),
        });
      }
    }
  }

  // 7. Věrohodnost
  for (const row of rows) {
    if (row.statement !== "aktiva" || NEGATIVE_ALLOWED.has(row.code)) continue;
    for (const [period, f] of PERIODS) {
      const v = row[f];
      if (v !== null && v < 0) {
        issues.push({
          code: "ZAPORNA_AKTIVA",
          severity: "chyba",
          message: `${lbl(row.code)} má záporné netto (${fmtInt(v)}) – ${PERIOD_TXT[period]}.`,
          rows: [row.code],
          period,
          pages: [row.page],
        });
      }
    }
  }
  const assets = ix.get(C.AKTIVA, "current");
  if (assets !== null) {
    const small = assets < 1_000_000;
    if (small && meta.audit_report_attached) {
      issues.push({
        code: "JEDNOTKA_PODEZRELA",
        severity: "chyba",
        message: `Aktiva celkem jsou jen ${fmtInt(assets)} Kč, ale závěrka má zprávu auditora. Pravděpodobně je špatně jednotka (Kč × tis. Kč).`,
        rows: [C.AKTIVA],
        pages: ix.pages([C.AKTIVA]),
      });
    } else if (small && (meta.avg_employees ?? 0) >= 50) {
      issues.push({
        code: "JEDNOTKA_PODEZRELA",
        severity: "chyba",
        message: `Aktiva celkem jsou jen ${fmtInt(assets)} Kč při ${meta.avg_employees} zaměstnancích. Pravděpodobně je špatně jednotka.`,
        rows: [C.AKTIVA],
        pages: ix.pages([C.AKTIVA]),
      });
    } else if (assets > 5_000_000_000_000) {
      issues.push({
        code: "JEDNOTKA_PODEZRELA",
        severity: "chyba",
        message: `Aktiva celkem vycházejí na ${fmtInt(assets)} Kč (víc než 5 bilionů). Pravděpodobně je špatně jednotka.`,
        rows: [C.AKTIVA],
        pages: ix.pages([C.AKTIVA]),
      });
    } else if (meta.unit === "Kc" && assets >= 10_000_000_000) {
      issues.push({
        code: "JEDNOTKA_PODEZRELA",
        severity: "varovani",
        message: `Aktiva celkem ${fmtInt(assets)} Kč při jednotce Kč – velké firmy obvykle vykazují v tis. Kč. Ověřte jednotku.`,
        rows: [C.AKTIVA],
      });
    }
  }
  return issues;
}

export function hasErrors(issues: CheckIssue[]): boolean {
  return issues.some((i) => i.severity === "chyba");
}
