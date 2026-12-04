import type { Statement } from "./radky.ts";
import type { UsageRecord } from "../lib/cost.ts";

export type Unit = "Kc" | "tis_Kc" | "mil_Kc";
export const UNIT_MULTIPLIER: Record<Unit, number> = { Kc: 1, tis_Kc: 1_000, mil_Kc: 1_000_000 };
export const UNIT_LABEL: Record<Unit, string> = { Kc: "Kč", tis_Kc: "tis. Kč", mil_Kc: "mil. Kč" };

/** Řádek, jak ho vrací Claude (hodnoty v jednotce dokumentu). */
export interface ExtractedRow {
  statement: "aktiva" | "pasiva" | "vzz";
  code: string;
  label_in_doc: string;
  current_gross: number | null;
  current_adj: number | null;
  current: number | null;
  previous: number | null;
  page: number;
}

export interface DocumentMeta {
  is_financial_statement: boolean;
  ico: string | null;
  company_name: string | null;
  balance_sheet_date: string | null; // YYYY-MM-DD
  period_from: string | null;
  period_to: string | null;
  unit: Unit;
  scope: "plny" | "zkraceny";
  pl_classification: "druhove" | "ucelove" | "chybi";
  legislation: "od_2016" | "pred_2016" | "nelze_urcit";
  consolidated: boolean;
  audit_report_attached: boolean;
  audit_opinion: "bez_vyhrad" | "s_vyhradou" | "zaporny" | "odmitnuti" | "neni";
  avg_employees: number | null;
  pages_balance_sheet: number[];
  pages_profit_loss: number[];
  notes: string;
}

export interface ExtractionOutput {
  meta: DocumentMeta;
  rows: ExtractedRow[];
}

/** Normalizovaný řádek: částky v celých Kč (integer) + původní hodnota a jednotka. */
export interface NormRow {
  code: string;
  statement: Statement;
  label_in_doc: string;
  page: number;
  current_gross: number | null;
  current_adj: number | null;
  current: number | null;
  previous: number | null;
  original: {
    unit: Unit;
    current_gross: number | null;
    current_adj: number | null;
    current: number | null;
    previous: number | null;
  };
}

export type CheckSeverity = "chyba" | "varovani";

export interface CheckIssue {
  code: string; // např. "BILANCNI_ROVNOST"
  severity: CheckSeverity;
  message: string; // česky, srozumitelně
  rows: string[]; // dotčené kódy řádků
  period?: "bezne" | "minule";
  expected?: number;
  actual?: number;
  diff?: number;
  pages?: number[];
}

export type Status = "ok" | "ok_po_opakovani" | "k_revizi" | "chyba_dokumentu";

export interface Attempt {
  n: number;
  model: string;
  prompt_version: string;
  started_at: string;
  duration_ms: number;
  usage: UsageRecord[];
  cost_usd: number;
  stop_reason: string | null;
  fallback_used: boolean;
  raw_response: string;
  error: string | null;
  output: ExtractionOutput | null;
  rows: NormRow[];
  issues: CheckIssue[];
}

export interface ExtractionRecord {
  schema_version: string;
  tool_version: string;
  input: { file: string; sha256: string; bytes: number };
  ico: string;
  year: number;
  created_at: string;
  status: Status;
  final_attempt: number | null;
  meta: DocumentMeta | null;
  rows: NormRow[];
  issues: CheckIssue[];
  attempts: Attempt[];
  totals: { input_tokens: number; output_tokens: number; cost_usd: number };
}
