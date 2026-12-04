import "server-only";
import { createHash } from "node:crypto";
import { parseUzXml } from "@/extract/xml";
import { normalize } from "@/extract/normalize";
import { hasErrors, runChecks } from "@/validate/checks";
import { SCHEMA_VERSION } from "@/schema/radky";
import { TOOL_VERSION } from "@/lib/version";
import type { ExtractionRecord } from "@/schema/types";
import { downloadFile, listFiles, type SbirkaFile } from "./sbirka";
import { mergePdfs } from "./merge-pdf";
import {
  createExtraction, findDocumentBySha, insertDocument, insertFinishedExtraction, listDocuments, uploadFile,
  type ExtractionStatus,
} from "./repo";

// Přílohu, přehled o peněžních tocích a o změnách vlastního kapitálu do analýzy neposíláme.
const SKIP_PDF = /příloh|priloh|peněžních|penezn|změnách|zmenach|vlastního kapitálu|vlastniho kapitalu/i;
const MAX_PDF_BYTES = 32 * 1024 * 1024; // limit Claude API pro PDF

export interface YearImport {
  year: number;
  kind: "xml" | "pdf" | "preskoceno";
  status: ExtractionStatus | null;
  file_name: string | null;
  note: string | null;
}

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

/**
 * Stáhne listiny jednoho roku ze Sbírky listin a založí z nich závěrku.
 * Datový soubor (UZ-…xml) má přednost: čísla se převezmou bez Clauda a
 * zkontrolují kódem. Jinak se PDF s výkazy spojí a analýzu udělá Claude.
 */
export async function importYear(ico: string, year: number, details: string[]): Promise<YearImport> {
  const existing = (await listDocuments(ico)).filter((d) => d.year === year);
  if (existing.length) {
    return { year, kind: "preskoceno", status: null, file_name: existing[0].file_name, note: "Závěrka za tento rok už v aplikaci je." };
  }

  const files: SbirkaFile[] = [];
  for (const d of details) for (const f of await listFiles(d)) if (!files.some((x) => x.name === f.name)) files.push(f);

  const xml = files.find((f) => /^UZ-.*\.xml$/i.test(f.name));
  if (xml) return importXml(ico, year, xml, files);

  const pdfs = files.filter((f) => /\.pdf$/i.test(f.name) && !SKIP_PDF.test(f.name));
  if (!pdfs.length) return { year, kind: "preskoceno", status: null, file_name: null, note: "Ve Sbírce listin k tomuto roku není PDF s výkazy." };
  const parts: Buffer[] = [];
  for (const f of pdfs) parts.push(await downloadFile(f.url));
  const pdf = await mergePdfs(parts);
  const hash = sha(pdf);
  const fileName = (pdfs.length === 1 ? pdfs[0].name : `Závěrka ${year} (${pdfs.map((f) => f.name).join(" + ")})`).slice(0, 190);
  const dup = await findDocumentBySha(ico, hash);
  if (dup) return { year, kind: "preskoceno", status: null, file_name: dup.file_name, note: "Stejný soubor už v aplikaci je." };
  const path = `${ico}/${year}/${hash.slice(0, 16)}.pdf`;
  await uploadFile(path, pdf, "application/pdf");
  const doc = await insertDocument({ ico, year, file_name: fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`, sha256: hash, bytes: pdf.length, storage_path: path });
  if (pdf.length > MAX_PDF_BYTES) {
    return { year, kind: "pdf", status: null, file_name: doc.file_name, note: "PDF je větší než 32 MB, Claude ho nepřijme. Analýzu nespouštím." };
  }
  const ex = await createExtraction(doc);
  return { year, kind: "pdf", status: ex.status, file_name: doc.file_name, note: null };
}

async function importXml(ico: string, sbirkaYear: number, xml: SbirkaFile, files: SbirkaFile[]): Promise<YearImport> {
  const xmlBuf = await downloadFile(xml.url);
  const { output, issues: xmlIssues } = parseUzXml(xmlBuf.toString("utf8"), ico);
  const norm = normalize(output);
  const issues = [...xmlIssues, ...norm.issues, ...runChecks(output.meta, norm.rows)];
  const status: ExtractionStatus = hasErrors(issues) ? "k_revizi" : "ok";
  const year = output.meta.balance_sheet_date ? Number(output.meta.balance_sheet_date.slice(0, 4)) : sbirkaYear;

  // Pro odkazy na zdroj uložíme i PDF se stejným jménem (vizualizace datového souboru).
  const pdfFile = files.find((f) => f.name.toLowerCase() === xml.name.toLowerCase().replace(/\.xml$/, ".pdf"));
  const main = pdfFile ? await downloadFile(pdfFile.url) : xmlBuf;
  const hash = sha(main);
  const dup = await findDocumentBySha(ico, hash);
  if (dup) return { year, kind: "preskoceno", status: null, file_name: dup.file_name, note: "Stejný soubor už v aplikaci je." };
  const base = `${ico}/${year}/${hash.slice(0, 16)}`;
  await uploadFile(`${base}.xml`, xmlBuf, "application/xml");
  if (pdfFile) await uploadFile(`${base}.pdf`, main, "application/pdf");
  const doc = await insertDocument({
    ico,
    year,
    file_name: (pdfFile ?? xml).name,
    sha256: hash,
    bytes: main.length,
    storage_path: pdfFile ? `${base}.pdf` : `${base}.xml`,
  });
  const record: ExtractionRecord = {
    schema_version: SCHEMA_VERSION,
    tool_version: TOOL_VERSION,
    input: { file: xml.name, sha256: sha(xmlBuf), bytes: xmlBuf.length },
    ico,
    year,
    created_at: new Date().toISOString(),
    status: status === "ok" ? "ok" : "k_revizi",
    final_attempt: null,
    meta: output.meta,
    rows: norm.rows,
    issues,
    attempts: [],
    totals: { input_tokens: 0, output_tokens: 0, cost_usd: 0 },
  };
  await insertFinishedExtraction(doc, status, record);
  return { year, kind: "xml", status, file_name: doc.file_name, note: null };
}
