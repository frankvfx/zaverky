/** CLI: extrakce souboru z disku s cache v data/extrakce/. */
import { readFileSync, existsSync } from "node:fs";
import { basename } from "node:path";
import { MODELS } from "../lib/cost";
import { latestPromptVersion } from "./prompt";
import { extractPdf, sha256, type ExtractOptions, type ExtractResult } from "./pipeline";
import { parseSampleName, readRecord, recordPath, writeJsonAtomic } from "../lib/store";

export async function extractFile(file: string, opts: ExtractOptions = {}): Promise<ExtractResult> {
  const pdf = readFileSync(file);
  const hash = sha256(pdf);
  const named = parseSampleName(file);
  const firstModel = opts.firstModel ?? MODELS.extract;

  // Cache: stejný soubor + stejná verze promptu + stejný model = nevolat API znovu.
  if (named && !opts.force) {
    const p = recordPath(named.ico, named.year, opts.outRoot);
    if (existsSync(p)) {
      const old = readRecord(p);
      if (old.input.sha256 === hash && old.attempts[0]?.prompt_version === latestPromptVersion() && old.attempts[0]?.model === firstModel) {
        return { record: old, path: p, skipped: true };
      }
    }
  }
  const record = await extractPdf(pdf, { file: basename(file), ico: named?.ico, year: named?.year }, opts);
  const path = recordPath(record.ico, record.year, opts.outRoot);
  writeJsonAtomic(path, record);
  return { record, path, skipped: false };
}
