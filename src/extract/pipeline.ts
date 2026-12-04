/**
 * Pipeline extrakce: pokus 1 (Sonnet) → kontroly → případně pokus 2 (Opus
 * se seznamem selhaných kontrol) → stav. Rozdělená na kroky, aby webová
 * aplikace mohla každý pokus spustit v samostatném požadavku (časové limity
 * serverless funkcí) a CLI/testy celou pipeline najednou.
 */
import { createHash } from "node:crypto";
import { MODELS } from "../lib/cost";
import { callExtraction } from "./claude";
import { normalize } from "./normalize";
import { latestPromptVersion, loadSystemPrompt, retryInstructions } from "./prompt";
import { runChecks, hasErrors } from "../validate/checks";
import { SCHEMA_VERSION } from "../schema/radky";
import type { Attempt, CheckIssue, ExtractionRecord, Status } from "../schema/types";
import { TOOL_VERSION } from "../lib/version";

export function sha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

export type CallFn = typeof callExtraction;

export interface AttemptPlan {
  n: number;
  model: string;
  /** Doplněk promptu (seznam selhaných kontrol) u opakování. */
  extra: string | null;
}

const BASE_USER_TEXT =
  "Vytěž rozvahu a výkaz zisku a ztráty z přiloženého PDF podle instrukcí. Vrať jen strukturovaný výstup.";

export async function runAttempt(pdf: Buffer, plan: AttemptPlan, opts: { promptVersion?: string; call?: CallFn } = {}): Promise<Attempt> {
  const promptVersion = opts.promptVersion ?? latestPromptVersion();
  const started = new Date().toISOString();
  const res = await (opts.call ?? callExtraction)({
    model: plan.model,
    system: loadSystemPrompt(promptVersion),
    pdf,
    userText: plan.extra ? `${BASE_USER_TEXT}\n\n${plan.extra}` : BASE_USER_TEXT,
  });
  let rows: Attempt["rows"] = [];
  let issues: CheckIssue[] = [];
  if (res.output) {
    if (res.output.meta.is_financial_statement) {
      const norm = normalize(res.output);
      rows = norm.rows;
      issues = [...norm.issues, ...runChecks(res.output.meta, norm.rows)];
    }
  } else {
    issues = [{ code: "EXTRAKCE_SELHALA", severity: "chyba", message: res.error ?? "Extrakce selhala.", rows: [] }];
  }
  return {
    n: plan.n,
    model: plan.model,
    prompt_version: promptVersion,
    started_at: started,
    duration_ms: res.duration_ms,
    usage: res.usage,
    cost_usd: res.cost_usd,
    stop_reason: res.stop_reason,
    fallback_used: res.fallback_used,
    raw_response: res.raw,
    error: res.error,
    output: res.output,
    rows,
    issues,
  };
}

export type Decision =
  | { done: true; status: Status; final: Attempt }
  | { done: false; plan: AttemptPlan };

/** Co dál po dosavadních pokusech. */
export function decide(attempts: Attempt[], opts: { firstModel?: string; retryModel?: string | null } = {}): Decision {
  const firstModel = opts.firstModel ?? MODELS.extract;
  const retryModel = opts.retryModel === undefined ? MODELS.retry : opts.retryModel;
  const [a1, a2] = attempts;
  if (!a1) return { done: false, plan: { n: 1, model: firstModel, extra: null } };
  const notStatement = (a: Attempt) => !!a.output && !a.output.meta.is_financial_statement;
  if (notStatement(a1)) return { done: true, status: "chyba_dokumentu", final: a1 };
  if (!hasErrors(a1.issues)) return { done: true, status: "ok", final: a1 };
  if (!retryModel) return { done: true, status: "k_revizi", final: a1 };
  if (!a2) {
    return { done: false, plan: { n: 2, model: retryModel, extra: a1.output ? retryInstructions(a1.issues) : null } };
  }
  if (notStatement(a2)) return { done: true, status: "chyba_dokumentu", final: a2 };
  if (!hasErrors(a2.issues)) return { done: true, status: "ok_po_opakovani", final: a2 };
  // Ponecháme pokus s menším počtem chyb (bez úprav čísel).
  const errs = (a: Attempt) => (a.output ? a.issues.filter((i) => i.severity === "chyba").length : Infinity);
  return { done: true, status: "k_revizi", final: errs(a2) <= errs(a1) ? a2 : a1 };
}

export function buildRecord(args: {
  file: string;
  sha256: string;
  bytes: number;
  ico?: string | null;
  year?: number | null;
  attempts: Attempt[];
  status: Status;
  final: Attempt;
}): ExtractionRecord {
  const { final, attempts, status } = args;
  const meta = final.output?.meta ?? null;
  const metaIco = meta?.ico?.replace(/\s/g, "") ?? null;
  const metaYear = meta?.balance_sheet_date ? Number(meta.balance_sheet_date.slice(0, 4)) : null;
  const ico = args.ico ?? metaIco ?? "00000000";
  const year = args.year ?? metaYear ?? new Date().getFullYear();
  const issues = [...final.issues];
  if (args.ico && metaIco && metaIco !== args.ico) {
    issues.push({
      code: "ICO_NESEDI",
      severity: "varovani",
      message: `Dokument je zařazený k IČO ${args.ico}, ale v dokumentu je IČO ${meta?.ico}.`,
      rows: [],
    });
  }
  if (args.year && metaYear && metaYear !== args.year) {
    issues.push({
      code: "ROK_NESEDI",
      severity: "varovani",
      message: `Dokument je zařazený k roku ${args.year}, ale rozvahový den v dokumentu je ${meta?.balance_sheet_date}.`,
      rows: [],
    });
  }
  return {
    schema_version: SCHEMA_VERSION,
    tool_version: TOOL_VERSION,
    input: { file: args.file, sha256: args.sha256, bytes: args.bytes },
    ico,
    year,
    created_at: new Date().toISOString(),
    status,
    final_attempt: final.n,
    meta,
    rows: status === "chyba_dokumentu" ? [] : final.rows,
    issues,
    attempts,
    totals: {
      input_tokens: attempts.reduce((s, a) => s + a.usage.reduce((t, u) => t + u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens, 0), 0),
      output_tokens: attempts.reduce((s, a) => s + a.usage.reduce((t, u) => t + u.output_tokens, 0), 0),
      cost_usd: attempts.reduce((s, a) => s + a.cost_usd, 0),
    },
  };
}

// ---- Celá pipeline najednou (CLI a testy) ----

export interface ExtractOptions {
  force?: boolean;
  firstModel?: string;
  retryModel?: string | null;
  outRoot?: string;
  log?: (msg: string) => void;
  call?: CallFn;
}

export interface ExtractResult {
  record: ExtractionRecord;
  path: string;
  skipped: boolean;
}

export async function extractPdf(
  pdf: Buffer,
  info: { file: string; ico?: string | null; year?: number | null },
  opts: Omit<ExtractOptions, "force" | "outRoot"> = {},
): Promise<ExtractionRecord> {
  const attempts: Attempt[] = [];
  const promptVersion = latestPromptVersion();
  for (;;) {
    const d = decide(attempts, opts);
    if (d.done) {
      return buildRecord({ file: info.file, sha256: sha256(pdf), bytes: pdf.byteLength, ico: info.ico, year: info.year, attempts, status: d.status, final: d.final });
    }
    opts.log?.(`  pokus ${d.plan.n}: ${d.plan.model} …`);
    attempts.push(await runAttempt(pdf, d.plan, { promptVersion, call: opts.call }));
  }
}
