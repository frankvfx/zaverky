import { NextResponse } from "next/server";
import { claimStep, downloadPdf, getDocument, getExtraction, saveExtraction } from "@/server/repo";
import { handle, UserError } from "@/server/http";
import { buildRecord, decide, runAttempt } from "@/extract/pipeline";

// Jeden pokus extrakce (Sonnet, případně Opus) trvá desítky sekund až minuty.
export const maxDuration = 300;
const STALE_MS = 6 * 60 * 1000;

/**
 * Spustí další krok analýzy: jeden pokus extrakce a kontroly. Když je potřeba
 * opakování, nechá stav „ceka“ a klient zavolá znovu. Každý pokus je tak
 * samostatný požadavek a vejde se do časového limitu funkce.
 */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = (await ctx.params).id;
  const ex = await claimStep(id, STALE_MS);
  if (!ex) {
    const cur = await getExtraction(id);
    if (!cur) throw new UserError("Analýza neexistuje.", 404);
    return NextResponse.json({ extraction: cur }); // hotovo nebo právě běží jinde
  }
  try {
    const doc = await getDocument(ex.document_id);
    if (!doc) throw new UserError("Listina k analýze už neexistuje.", 404);
    const attempts = ex.attempts ?? [];
    let d = decide(attempts);
    if (!d.done) {
      const pdf = await downloadPdf(doc.storage_path);
      attempts.push(await runAttempt(pdf, d.plan));
      d = decide(attempts);
    }
    const cost = attempts.reduce((s, a) => s + a.cost_usd, 0);
    if (d.done) {
      const record = buildRecord({
        file: doc.file_name,
        sha256: doc.sha256,
        bytes: doc.bytes,
        ico: doc.ico,
        year: doc.year,
        attempts,
        status: d.status,
        final: d.final,
      });
      await saveExtraction(id, { status: d.status, attempts, record, cost_usd: cost, error: null, step_started_at: null });
    } else {
      await saveExtraction(id, { status: "ceka", attempts, cost_usd: cost, step_started_at: null });
    }
    return NextResponse.json({ extraction: await getExtraction(id) });
  } catch (e) {
    const msg = (e as Error).message;
    // Chybějící klíč nebo jiná chyba prostředí: analýzu označíme jako selhanou s důvodem.
    await saveExtraction(id, { status: "selhalo", error: msg, step_started_at: null });
    throw e;
  }
});
