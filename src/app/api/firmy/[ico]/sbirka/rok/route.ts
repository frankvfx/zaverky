import { NextResponse } from "next/server";
import { getCompany } from "@/server/repo";
import { handle, UserError, validIco } from "@/server/http";
import { SbirkaError, validDetailUrl } from "@/server/sbirka";
import { importYear } from "@/server/import-year";

// Velké výroční zprávy se stahují desítky sekund (1 požadavek za sekundu).
export const maxDuration = 300;

/** Stáhne listiny jednoho roku a založí závěrku (z XML hotovou, z PDF k analýze). */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ ico: string }> }) => {
  const ico = validIco((await ctx.params).ico);
  const b = (await req.json()) as { year?: number; details?: string[] };
  if (!Number.isInteger(b.year) || b.year! < 1990 || b.year! > 2100) throw new UserError("Rok musí být mezi 1990 a 2100.");
  if (!Array.isArray(b.details) || !b.details.length || b.details.length > 10 || !b.details.every(validDetailUrl)) {
    throw new UserError("Chybné odkazy na listiny. Načtěte seznam ze Sbírky listin znovu.");
  }
  if (!(await getCompany(ico))) throw new UserError("Firma není uložená. Otevřete ji nejdřív z vyhledávání.", 404);
  try {
    return NextResponse.json({ result: await importYear(ico, b.year!, b.details) });
  } catch (e) {
    if (e instanceof SbirkaError) throw new UserError(e.message, 502);
    throw e;
  }
});
