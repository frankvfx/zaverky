import { NextResponse } from "next/server";
import { createExtraction, getDocument, latestExtractions } from "@/server/repo";
import { handle, UserError } from "@/server/http";

/** Založí analýzu listiny. Samotné pokusy spouští klient přes /api/extrakce/[id]/krok. */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const doc = await getDocument((await ctx.params).id);
  if (!doc) throw new UserError("Listina neexistuje.", 404);
  const running = (await latestExtractions(doc.ico)).get(doc.id);
  if (running && (running.status === "ceka" || running.status === "bezi")) {
    return NextResponse.json({ extraction: running });
  }
  return NextResponse.json({ extraction: await createExtraction(doc) });
});
