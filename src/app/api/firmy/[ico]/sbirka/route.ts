import { NextResponse } from "next/server";
import { getCompany, listDocuments } from "@/server/repo";
import { handle, UserError, validIco } from "@/server/http";
import { listStatements, SbirkaError } from "@/server/sbirka";

export const maxDuration = 60;

/** Přehled let, za která jsou ve Sbírce listin účetní závěrky nebo výroční zprávy. */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ ico: string }> }) => {
  const ico = validIco((await ctx.params).ico);
  if (!(await getCompany(ico))) throw new UserError("Firma není uložená. Otevřete ji nejdřív z vyhledávání.", 404);
  let docs;
  try {
    docs = await listStatements(ico);
  } catch (e) {
    if (e instanceof SbirkaError) throw new UserError(e.message, 502);
    throw e;
  }
  const have = new Set((await listDocuments(ico)).map((d) => d.year));
  const years = [...new Set(docs.map((d) => d.year))]
    .sort((a, b) => b - a)
    .map((year) => ({ year, details: docs.filter((d) => d.year === year).map((d) => d.detail), already: have.has(year) }));
  return NextResponse.json({ years });
});
