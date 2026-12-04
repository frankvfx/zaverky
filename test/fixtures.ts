/**
 * Syntetická, vnitřně konzistentní závěrka (tis. Kč, plný rozsah, druhové
 * členění). Čísla jsou vymyšlená, ale všechny účetní rovnice sedí.
 */
import type { ExtractedRow, ExtractionOutput } from "../src/schema/types.ts";

type R = [code: string, label: string, cur: number | null, prev: number | null, gross?: number, adj?: number];

const A: R[] = [
  ["A_TOTAL", "", 50_000, 46_000, 80_000, 30_000],
  ["A_B", "B.", 30_000, 28_000, 60_000, 30_000],
  ["A_B_I", "B.I.", 2_000, 1_500, 5_000, 3_000],
  ["A_B_I_2", "B.I.2.", 2_000, 1_500, 5_000, 3_000],
  ["A_B_I_2_1", "B.I.2.1.", 2_000, 1_500, 5_000, 3_000],
  ["A_B_II", "B.II.", 28_000, 26_500, 55_000, 27_000],
  ["A_B_II_1", "B.II.1.", 20_000, 19_000, 35_000, 15_000],
  ["A_B_II_1_1", "B.II.1.1.", 5_000, 5_000, 5_000, 0],
  ["A_B_II_1_2", "B.II.1.2.", 15_000, 14_000, 30_000, 15_000],
  ["A_B_II_2", "B.II.2.", 8_000, 7_500, 20_000, 12_000],
  ["A_C", "C.", 19_500, 17_600, 19_500, 0],
  ["A_C_I", "C.I.", 6_000, 5_500, 6_000, 0],
  ["A_C_I_1", "C.I.1.", 2_500, 2_000, 2_500, 0],
  ["A_C_I_3", "C.I.3.", 3_500, 3_500, 3_500, 0],
  ["A_C_I_3_1", "C.I.3.1.", 3_500, 3_500, 3_500, 0],
  ["A_C_II", "C.II.", 9_500, 8_100, 9_500, 0],
  ["A_C_II_2", "C.II.2.", 9_500, 8_100, 9_500, 0],
  ["A_C_II_2_1", "C.II.2.1.", 8_000, 7_000, 8_000, 0],
  ["A_C_II_2_4", "C.II.2.4.", 1_500, 1_100, 1_500, 0],
  ["A_C_II_2_4_3", "C.II.2.4.3.", 1_500, 1_100, 1_500, 0],
  ["A_C_IV", "C.IV.", 4_000, 4_000, 4_000, 0],
  ["A_C_IV_2", "C.IV.2.", 4_000, 4_000, 4_000, 0],
  ["A_D", "D.", 500, 400, 500, 0],
  ["A_D_1", "D.1.", 500, 400, 500, 0],
];

const P: R[] = [
  ["P_TOTAL", "", 50_000, 46_000],
  ["P_A", "A.", 30_000, 27_000],
  ["P_A_I", "A.I.", 10_000, 10_000],
  ["P_A_I_1", "A.I.1.", 10_000, 10_000],
  ["P_A_IV", "A.IV.", 17_000, 14_000],
  ["P_A_IV_1", "A.IV.1.", 17_000, 14_000],
  ["P_A_V", "A.V.", 3_000, 3_000],
  ["P_BC", "B.+C.", 19_800, 18_700],
  ["P_B", "B.", 800, 700],
  ["P_B_4", "B.4.", 800, 700],
  ["P_C", "C.", 19_000, 18_000],
  ["P_C_I", "C.I.", 8_000, 9_000],
  ["P_C_I_2", "C.I.2.", 8_000, 9_000],
  ["P_C_II", "C.II.", 11_000, 9_000],
  ["P_C_II_2", "C.II.2.", 2_000, 1_000],
  ["P_C_II_4", "C.II.4.", 6_000, 5_500],
  ["P_C_II_8", "C.II.8.", 3_000, 2_500],
  ["P_C_II_8_3", "C.II.8.3.", 1_200, 1_000],
  ["P_C_II_8_4", "C.II.8.4.", 700, 600],
  ["P_C_II_8_5", "C.II.8.5.", 1_100, 900],
  ["P_D", "D.", 200, 300],
  ["P_D_1", "D.1.", 200, 300],
];

// Provozní VH = 60000 + 5000 + 1000 − 40000 − (−500) − (−200) − 15000 − 6000 − 1500 = 4200
const V: R[] = [
  ["VD_RI", "I.", 60_000, 55_000],
  ["VD_RII", "II.", 5_000, 4_000],
  ["VD_A", "A.", 40_000, 36_000],
  ["VD_A_1", "A.1.", 4_000, 3_200],
  ["VD_A_2", "A.2.", 20_000, 18_000],
  ["VD_A_3", "A.3.", 16_000, 14_800],
  ["VD_B", "B.", -500, 300],
  ["VD_C", "C.", -200, -100],
  ["VD_D", "D.", 15_000, 14_000],
  ["VD_D_1", "D.1.", 11_200, 10_450],
  ["VD_D_2", "D.2.", 3_800, 3_550],
  ["VD_E", "E.", 6_000, 5_200],
  ["VD_E_1", "E.1.", 6_000, 5_200],
  ["VD_RIII", "III.", 1_000, 900],
  ["VD_RIII_3", "III.3.", 1_000, 900],
  ["VD_F", "F.", 1_500, 1_400],
  ["VD_F_3", "F.3.", 300, 300],
  ["VD_F_5", "F.5.", 1_200, 1_100],
  ["VD_PROV", "*", 4_200, 3_100],
  ["VD_RVI", "VI.", 50, 40],
  ["VD_RVI_2", "VI.2.", 50, 40],
  ["VD_J", "J.", 500, 600],
  ["VD_J_2", "J.2.", 500, 600],
  ["VD_K", "K.", 50, 40],
  ["VD_FIN", "*", -500, -600],
  ["VD_PRED", "**", 3_700, 2_500],
  ["VD_L", "L.", 700, -500],
  ["VD_L_1", "L.1.", 700, 200],
  ["VD_L_2", "L.2.", 0, -700],
  ["VD_PO", "**", 3_000, 3_000],
  ["VD_UO", "***", 3_000, 3_000],
  ["VD_OBRAT", "*", 66_050, 59_940],
];

function rows(statement: ExtractedRow["statement"], rs: R[], page: number): ExtractedRow[] {
  return rs.map(([code, label, cur, prev, gross, adj]) => ({
    statement,
    code,
    label_in_doc: label,
    current_gross: gross ?? null,
    current_adj: adj ?? null,
    current: cur,
    previous: prev,
    page,
  }));
}

export function sampleOutput(): ExtractionOutput {
  return {
    meta: {
      is_financial_statement: true,
      ico: "12345678",
      company_name: "Vzorová výroba s.r.o.",
      balance_sheet_date: "2024-12-31",
      period_from: "2024-01-01",
      period_to: "2024-12-31",
      unit: "tis_Kc",
      scope: "plny",
      pl_classification: "druhove",
      legislation: "od_2016",
      consolidated: false,
      audit_report_attached: true,
      audit_opinion: "bez_vyhrad",
      avg_employees: 42,
      pages_balance_sheet: [3, 4],
      pages_profit_loss: [5],
      notes: "",
    },
    rows: [...rows("aktiva", A, 3), ...rows("pasiva", P, 4), ...rows("vzz", V, 5)],
  };
}

export function setRow(out: ExtractionOutput, code: string, patch: Partial<ExtractedRow>): ExtractionOutput {
  return { ...out, rows: out.rows.map((r) => (r.code === code ? { ...r, ...patch } : r)) };
}
