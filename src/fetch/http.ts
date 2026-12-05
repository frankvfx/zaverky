/**
 * Šetrný HTTP klient pro ARES a justice.cz (pravidla z CLAUDE.md):
 * nejvýš 1 požadavek za sekundu, vlastní User-Agent (kontakt nepovinný), cache na
 * disku, při 429/5xx exponenciální čekání.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dirs, TOOL_VERSION } from "../lib/store";

const MIN_INTERVAL_MS = 1000;
let last = 0;

function userAgent(): string {
  // Kontakt je nepovinný: osobní e-mail se nikam neposílá, pokud ho uživatel výslovně nenastaví.
  const contact = process.env.ZAVERKY_CONTACT?.trim();
  return `zaverky/${TOOL_VERSION} (analyza ucetnich zaverek; 1 req/s${contact ? `; kontakt: ${contact}` : ""})`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function politeGet(url: string, opts: { cache?: boolean; accept?: string } = {}): Promise<Buffer> {
  const cacheDir = join(dirs.cache(), "http");
  const key = createHash("sha256").update(url).digest("hex");
  const cacheFile = join(cacheDir, key);
  if (opts.cache !== false && existsSync(cacheFile)) return readFileSync(cacheFile);

  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = last + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const res = await fetch(url, { headers: { "User-Agent": userAgent(), Accept: opts.accept ?? "*/*" } });
    if (res.status === 429 || res.status >= 500) {
      const backoff = Math.min(60_000, 2000 * 2 ** attempt);
      console.warn(`  ${res.status} z ${new URL(url).host}, čekám ${backoff / 1000} s…`);
      await sleep(backoff);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} pro ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (opts.cache !== false) {
      mkdirSync(cacheDir, { recursive: true });
      writeFileSync(cacheFile, buf);
    }
    return buf;
  }
  throw new Error(`Server ${new URL(url).host} opakovaně nedostupný: ${url}`);
}
