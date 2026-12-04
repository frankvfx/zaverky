import "server-only";
import { env } from "./env";

/**
 * Sbírka listin na or.justice.cz. Šetrně podle CLAUDE.md: nejvýš 1 požadavek
 * za sekundu (v rámci jedné instance funkce; klient volá kroky postupně),
 * vlastní User-Agent s kontaktem, při 429/5xx exponenciální čekání.
 * Stránky necachujeme: odkazy na soubory v nich po čase vyprší.
 */
const BASE = "https://or.justice.cz/ias/ui/";
const ORIGIN = "https://or.justice.cz";
const MIN_INTERVAL_MS = 1000;
const TRIES = 5;
let last = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function userAgent(): string {
  const contact = env.contact();
  return `zaverky/0.3 (analyza ucetnich zaverek; 1 req/s${contact ? `; kontakt: ${contact}` : ""})`;
}

export class SbirkaError extends Error {}

async function get(url: string, kind: "page" | "file"): Promise<Buffer> {
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const wait = last + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    let res: Response;
    try {
      res = await fetch(url, { headers: { "User-Agent": userAgent() }, cache: "no-store" });
    } catch {
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(Math.min(30_000, 2000 * 2 ** attempt));
      continue;
    }
    if (!res.ok) throw new SbirkaError(`justice.cz odpověděl chybou ${res.status}.`);
    const buf = Buffer.from(await res.arrayBuffer());
    // Místo souboru občas přijde HTML stránka „Nenalezeno“; po chvíli to obvykle projde.
    if (kind === "file" && /^\s*<!DOCTYPE html|^\s*<html/i.test(buf.subarray(0, 64).toString("utf8"))) {
      await sleep(Math.min(30_000, 3000 * 2 ** attempt));
      continue;
    }
    return buf;
  }
  throw new SbirkaError("justice.cz je teď opakovaně nedostupný. Zkuste to za pár minut znovu.");
}

const page = async (url: string) => (await get(url, "page")).toString("utf8");
export const downloadFile = (url: string) => get(url, "file");

const unesc = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const strip = (s: string) => unesc(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

export interface SbirkaDoc {
  type: "účetní závěrka" | "výroční zpráva";
  year: number;
  detail: string;
}

/** Seznam účetních závěrek a výročních zpráv firmy ve Sbírce listin. */
export async function listStatements(ico: string): Promise<SbirkaDoc[]> {
  const search = await page(`${BASE}rejstrik-$firma?ico=${ico}`);
  const subj = /vypis-sl-firma\?subjektId=(\d+)/.exec(search)?.[1];
  if (!subj) throw new SbirkaError("Firma ve Sbírce listin není. Nemusí být zapsaná v obchodním rejstříku.");
  const html = await page(`${BASE}vypis-sl-firma?subjektId=${subj}`);
  const docs: SbirkaDoc[] = [];
  for (const r of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const t = strip(r[1]);
    const l = /href="\.\/(vypis-sl-detail[^"]*)"/.exec(r[1]);
    const m = /(účetní závěrka|výroční zpráva)\s*\[(\d{4})\]/.exec(t);
    if (l && m) docs.push({ type: m[1] as SbirkaDoc["type"], year: Number(m[2]), detail: BASE + unesc(l[1]) });
  }
  return docs;
}

/** Odkaz na detail listiny přijatý od klienta: povolujeme jen stránky Sbírky listin. */
export function validDetailUrl(u: string): boolean {
  return typeof u === "string" && u.startsWith(`${BASE}vypis-sl-detail?`) && !/[\s"<>]/.test(u);
}

export interface SbirkaFile {
  name: string;
  url: string;
}

/** Soubory (PDF, XML) na stránce detailu listiny. */
export async function listFiles(detail: string): Promise<SbirkaFile[]> {
  if (!validDetailUrl(detail)) throw new SbirkaError("Neplatný odkaz na listinu.");
  const html = await page(detail);
  const out: SbirkaFile[] = [];
  for (const m of html.matchAll(/href="(\/ias\/content\/download\?id=[0-9a-f]+)"><span>([^<]+)<\/span>/g)) {
    out.push({ name: unesc(m[2]).trim(), url: ORIGIN + m[1] });
  }
  return out;
}
