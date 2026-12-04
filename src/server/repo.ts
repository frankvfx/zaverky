import "server-only";
import { db } from "./supabase";
import { BUCKET } from "./env";
import type { Attempt, ExtractionRecord } from "@/schema/types";
import type { AresSubject } from "./ares";

export type ExtractionStatus = "ceka" | "bezi" | "ok" | "ok_po_opakovani" | "k_revizi" | "chyba_dokumentu" | "selhalo";

export interface CompanyRow {
  ico: string;
  name: string;
  legal_form: string | null;
  address: string | null;
  nace: string[];
  ares_updated_at: string | null;
}

export interface DocumentRow {
  id: string;
  ico: string;
  year: number;
  file_name: string;
  sha256: string;
  bytes: number;
  storage_path: string;
  created_at: string;
}

export interface ExtractionRow {
  id: string;
  document_id: string;
  ico: string;
  year: number;
  status: ExtractionStatus;
  attempts: Attempt[];
  record: ExtractionRecord | null;
  cost_usd: number;
  error: string | null;
  step_started_at: string | null;
  created_at: string;
  updated_at: string;
}

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

// ---- Firmy ----

export async function upsertCompany(s: AresSubject): Promise<void> {
  check(
    await db().from("companies").upsert({
      ico: s.ico,
      name: s.obchodniJmeno,
      legal_form: s.pravniForma,
      address: s.sidlo,
      nace: s.czNace,
      ares_updated_at: new Date().toISOString(),
    }),
    "Uložení firmy",
  );
}

export async function getCompany(ico: string): Promise<CompanyRow | null> {
  return check(await db().from("companies").select("*").eq("ico", ico).maybeSingle(), "Načtení firmy") as CompanyRow | null;
}

export interface CompanyListItem extends CompanyRow {
  documents: number;
  last_year: number | null;
}

export async function listCompanies(): Promise<CompanyListItem[]> {
  const companies = check(await db().from("companies").select("*").order("name"), "Načtení firem") as CompanyRow[];
  const docs = check(await db().from("documents").select("ico, year"), "Načtení listin") as { ico: string; year: number }[];
  return companies.map((c) => {
    const mine = docs.filter((d) => d.ico === c.ico);
    return { ...c, documents: mine.length, last_year: mine.length ? Math.max(...mine.map((d) => d.year)) : null };
  });
}

// ---- Listiny ----

export async function listDocuments(ico: string): Promise<DocumentRow[]> {
  return check(await db().from("documents").select("*").eq("ico", ico).order("year", { ascending: false }), "Načtení listin") as DocumentRow[];
}

export async function getDocument(id: string): Promise<DocumentRow | null> {
  return check(await db().from("documents").select("*").eq("id", id).maybeSingle(), "Načtení listiny") as DocumentRow | null;
}

export async function findDocumentBySha(ico: string, sha256: string): Promise<DocumentRow | null> {
  return check(
    await db().from("documents").select("*").eq("ico", ico).eq("sha256", sha256).maybeSingle(),
    "Hledání listiny",
  ) as DocumentRow | null;
}

export async function insertDocument(d: Omit<DocumentRow, "id" | "created_at">): Promise<DocumentRow> {
  return check(await db().from("documents").insert(d).select().single(), "Uložení listiny") as DocumentRow;
}

export async function deleteDocument(doc: DocumentRow): Promise<void> {
  await db().storage.from(BUCKET).remove([doc.storage_path]);
  check(await db().from("documents").delete().eq("id", doc.id), "Smazání listiny");
}

export async function createUploadUrl(path: string): Promise<{ signedUrl: string; token: string; path: string }> {
  const res = await db().storage.from(BUCKET).createSignedUploadUrl(path);
  if (res.error) throw new Error(`Příprava nahrání: ${res.error.message}`);
  return res.data;
}

export async function downloadPdf(path: string): Promise<Buffer> {
  const res = await db().storage.from(BUCKET).download(path);
  if (res.error) throw new Error(`Stažení PDF: ${res.error.message}`);
  return Buffer.from(await res.data.arrayBuffer());
}

/** Odkazy na PDF platné 1 hodinu (bucket je soukromý). */
export async function signedPdfUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const res = await db().storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (res.error) throw new Error(`Odkazy na PDF: ${res.error.message}`);
  const out: Record<string, string> = {};
  for (const r of res.data) if (r.path && r.signedUrl) out[r.path] = r.signedUrl;
  return out;
}

// ---- Extrakce ----

export async function latestExtractions(ico: string): Promise<Map<string, ExtractionRow>> {
  const rows = check(
    await db().from("extractions").select("*").eq("ico", ico).order("created_at", { ascending: false }),
    "Načtení analýz",
  ) as ExtractionRow[];
  const byDoc = new Map<string, ExtractionRow>();
  for (const r of rows) if (!byDoc.has(r.document_id)) byDoc.set(r.document_id, r);
  return byDoc;
}

export async function getExtraction(id: string): Promise<ExtractionRow | null> {
  return check(await db().from("extractions").select("*").eq("id", id).maybeSingle(), "Načtení analýzy") as ExtractionRow | null;
}

export async function createExtraction(doc: DocumentRow): Promise<ExtractionRow> {
  return check(
    await db().from("extractions").insert({ document_id: doc.id, ico: doc.ico, year: doc.year, status: "ceka" }).select().single(),
    "Založení analýzy",
  ) as ExtractionRow;
}

/** Zamkne krok: jen pokud nikdo jiný právě neběží (nebo běh visí déle než `staleMs`). */
export async function claimStep(id: string, staleMs: number): Promise<ExtractionRow | null> {
  const staleBefore = new Date(Date.now() - staleMs).toISOString();
  const res = await db()
    .from("extractions")
    .update({ status: "bezi", step_started_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id)
    .or(`status.eq.ceka,and(status.eq.bezi,step_started_at.lt.${staleBefore})`)
    .select()
    .maybeSingle();
  return check(res, "Zahájení kroku analýzy") as ExtractionRow | null;
}

export async function saveExtraction(id: string, patch: Partial<Omit<ExtractionRow, "id">>): Promise<void> {
  check(
    await db().from("extractions").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id),
    "Uložení analýzy",
  );
}

/** Všechny dokončené záznamy firmy (poslední analýza ke každé listině). */
export async function recordsForCompany(ico: string): Promise<{ record: ExtractionRecord; doc: DocumentRow }[]> {
  const [docs, ex] = await Promise.all([listDocuments(ico), latestExtractions(ico)]);
  const out: { record: ExtractionRecord; doc: DocumentRow }[] = [];
  for (const d of docs) {
    const e = ex.get(d.id);
    if (e?.record) out.push({ record: e.record, doc: d });
  }
  return out;
}

/** Analýzy k revizi napříč firmami. */
export async function extractionsForReview(): Promise<(ExtractionRow & { company: string; storage_path: string })[]> {
  const rows = check(
    await db()
      .from("extractions")
      .select("*, documents!inner(storage_path, companies!inner(name))")
      .in("status", ["k_revizi", "selhalo"])
      .order("updated_at", { ascending: false }),
    "Načtení analýz k revizi",
  ) as (ExtractionRow & { documents: { storage_path: string; companies: { name: string } } })[];
  // jen poslední analýza každé listiny
  const latest = await db().from("extractions").select("id, document_id, created_at").order("created_at", { ascending: false });
  const newest = new Set<string>();
  const seen = new Set<string>();
  for (const r of (latest.data ?? []) as { id: string; document_id: string }[]) {
    if (!seen.has(r.document_id)) {
      seen.add(r.document_id);
      newest.add(r.id);
    }
  }
  return rows
    .filter((r) => newest.has(r.id))
    .map(({ documents, ...r }) => ({ ...r, company: documents.companies.name, storage_path: documents.storage_path }));
}

/** Hotová analýza bez volání Clauda (např. z datového souboru XML). */
export async function insertFinishedExtraction(doc: DocumentRow, status: ExtractionStatus, record: ExtractionRecord): Promise<ExtractionRow> {
  return check(
    await db()
      .from("extractions")
      .insert({ document_id: doc.id, ico: doc.ico, year: doc.year, status, record, attempts: [], cost_usd: 0 })
      .select()
      .single(),
    "Uložení analýzy",
  ) as ExtractionRow;
}

export async function uploadFile(path: string, body: Buffer, contentType: string): Promise<void> {
  const res = await db().storage.from(BUCKET).upload(path, body, { contentType, upsert: true });
  if (res.error) throw new Error(`Uložení souboru: ${res.error.message}`);
}
