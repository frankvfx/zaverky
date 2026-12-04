import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, renameSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { ExtractionRecord } from "../schema/types.ts";

export const DATA_DIR = process.env.ZAVERKY_DATA ?? "data";
export const dirs = {
  vzorky: () => join(DATA_DIR, "vzorky"),
  extrakce: () => join(DATA_DIR, "extrakce"),
  golden: () => join(DATA_DIR, "golden"),
  tabulky: () => join(DATA_DIR, "tabulky"),
  pdf: () => join(DATA_DIR, "pdf"),
  cache: () => join(DATA_DIR, "cache"),
};

export function sha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

/** "data/vzorky/12345678_2024.pdf" -> { ico: "12345678", year: 2024 } */
export function parseSampleName(file: string): { ico: string; year: number } | null {
  const m = /^(\d{8})_(\d{4})(?:[_-].*)?\.pdf$/i.exec(basename(file));
  return m ? { ico: m[1]!, year: Number(m[2]) } : null;
}

export function recordPath(ico: string, year: number, root = dirs.extrakce()): string {
  return join(root, ico, `${year}.json`);
}

export function writeJsonAtomic(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  renameSync(tmp, path);
}

export function readRecord(path: string): ExtractionRecord {
  return JSON.parse(readFileSync(path, "utf8")) as ExtractionRecord;
}

export function loadRecordsForIco(ico: string, root = dirs.extrakce()): ExtractionRecord[] {
  const dir = join(root, ico);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^\d{4}\.json$/.test(f))
    .map((f) => readRecord(join(dir, f)))
    .sort((a, b) => a.year - b.year);
}

export function listIcos(root = dirs.extrakce()): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root).filter((d) => /^\d{8}$/.test(d)).sort();
}

export function loadAllRecords(root = dirs.extrakce()): ExtractionRecord[] {
  return listIcos(root).flatMap((ico) => loadRecordsForIco(ico, root));
}

export function listPdfs(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".pdf"))
    .sort()
    .map((f) => join(dir, f));
}

export function loadEnv(): void {
  for (const f of [".env.local", ".env"]) {
    if (existsSync(f)) {
      process.loadEnvFile(f);
      return;
    }
  }
}

export const TOOL_VERSION = "0.1.0";
