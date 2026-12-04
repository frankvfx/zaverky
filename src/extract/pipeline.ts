import { readFileSync, existsSync } from "node:fs";
import { basename } from "node:path";
import { MODELS } from "../lib/cost.ts";
import { callExtraction } from "./claude.ts";
import { normalize } from "./normalize.ts";
import { latestPromptVersion, loadSystemPrompt, retryInstructions } from "./prompt.ts";
import { runChecks, hasErrors } from "../validate/checks.ts";
import { SCHEMA_VERSION } from "../schema/radky.ts";
import type { Attempt, CheckIssue, ExtractionRecord, Status } from "../schema/types.ts";
import { parseSampleName, readRecord, recordPath, sha256, writeJsonAtomic, TOOL_VERSION } from "../lib/store.ts";

export interface ExtractOptions {
  force?: boolean;
  firstModel?: string;
  retryModel?: string | null; // null = bez opakování
  outRoot?: string;
  log?: (msg: string) => void;
  /** Pro testy: náhrada volání Claude API. */
  call?: typeof callExtraction;
}

export interface ExtractResult {
  record: ExtractionRecord;
  path: string;
  skipped: boolean;
}

const BASE_USER_TEXT =
  "Vytěž rozvahu a výkaz zisku a ztráty z přiloženého PDF podle instrukcí. Vrať jen strukturovaný výstup.";

export async function extractFile(file: string, opts: ExtractOptions = {}): Promise<ExtractResult> {
  const log = opts.log ?? (() => {});
  const pdf = readFileSync(file);
  const hash = sha256(pdf);
  const named = parseSampleName(file);
  const promptVersion = latestPromptVersion();
  const firstModel = opts.firstModel ?? MODELS.extract;
  const retryModel = opts.retryModel === undefined ? MODELS.retry : opts.retryModel;

  // Cache: stejný soubor + stejná verze promptu + stejný model = nevolat API znovu.
  if (named && !opts.force) {
    const p = recordPath(named.ico, named.year, opts.outRoot);
    if (existsSync(p)) {
      const old = readRecord(p);
      if (old.input.sha256 === hash && old.attempts[0]?.prompt_version === promptVersion && old.attempts[0]?.model === firstModel) {
        return { record: old, path: p, skipped: true };
      }
    }
  }

  const system = loadSystemPrompt(promptVersion);
  const attempts: Attempt[] = [];

  async function attempt(n: number, model: string, extra: string | null): Promise<Attempt> {
    log(`  pokus ${n}: ${model} …`);
    const started = new Date().toISOString();
    const res = await (opts.call ?? callExtraction)({
      model,
      system,
      pdf,
      userText: extra ? `${BASE_USER_TEXT}\n\n${extra}` : BASE_USER_TEXT,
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
    const a: Attempt = {
      n,
      model,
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
    attempts.push(a);
    return a;
  }

  let status: Status;
  let final: Attempt;
  const a1 = await attempt(1, firstModel, null);
  if (a1.output && !a1.output.meta.is_financial_statement) {
    status = "chyba_dokumentu";
    final = a1;
  } else if (!hasErrors(a1.issues)) {
    status = "ok";
    final = a1;
  } else if (retryModel) {
    const a2 = await attempt(2, retryModel, a1.output ? retryInstructions(a1.issues) : null);
    if (a2.output && !a2.output.meta.is_financial_statement) {
      status = "chyba_dokumentu";
      final = a2;
    } else if (!hasErrors(a2.issues)) {
      status = "ok_po_opakovani";
      final = a2;
    } else {
      status = "k_revizi";
      // Ponecháme pokus s menším počtem chyb (bez úprav čísel).
      const errs = (a: Attempt) => (a.output ? a.issues.filter((i) => i.severity === "chyba").length : Infinity);
      final = errs(a2) <= errs(a1) ? a2 : a1;
    }
  } else {
    status = "k_revizi";
    final = a1;
  }

  const meta = final.output?.meta ?? null;
  const ico = named?.ico ?? meta?.ico?.replace(/\s/g, "") ?? "00000000";
  const year =
    named?.year ?? (meta?.balance_sheet_date ? Number(meta.balance_sheet_date.slice(0, 4)) : new Date().getFullYear());
  const issues = [...final.issues];
  if (named && meta?.ico && meta.ico.replace(/\s/g, "") !== named.ico) {
    issues.push({
      code: "ICO_NESEDI",
      severity: "varovani",
      message: `IČO v názvu souboru (${named.ico}) se liší od IČO v dokumentu (${meta.ico}).`,
      rows: [],
    });
  }
  if (named && meta?.balance_sheet_date && Number(meta.balance_sheet_date.slice(0, 4)) !== named.year) {
    issues.push({
      code: "ROK_NESEDI",
      severity: "varovani",
      message: `Rok v názvu souboru (${named.year}) se liší od rozvahového dne v dokumentu (${meta.balance_sheet_date}).`,
      rows: [],
    });
  }

  const record: ExtractionRecord = {
    schema_version: SCHEMA_VERSION,
    tool_version: TOOL_VERSION,
    input: { file: basename(file), sha256: hash, bytes: pdf.byteLength },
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
  const path = recordPath(ico, year, opts.outRoot);
  writeJsonAtomic(path, record);
  return { record, path, skipped: false };
}
