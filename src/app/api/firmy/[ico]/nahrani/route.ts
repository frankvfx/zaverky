import { NextResponse } from "next/server";
import { createUploadUrl, findDocumentBySha, getCompany } from "@/server/repo";
import { handle, UserError, validIco } from "@/server/http";

/** Krok 1 nahrání: podepsaná URL, na kterou prohlížeč nahraje PDF přímo do Supabase Storage. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ ico: string }> }) => {
  const ico = validIco((await ctx.params).ico);
  const { year, sha256 } = (await req.json()) as { year: number; sha256: string };
  if (!(await getCompany(ico))) throw new UserError("Firma není uložená. Otevřete ji nejdřív z vyhledávání.", 404);
  if (!Number.isInteger(year) || year < 1990 || year > 2100) throw new UserError("Rok musí být mezi 1990 a 2100.");
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new UserError("Chybný otisk souboru.");
  const dup = await findDocumentBySha(ico, sha256);
  if (dup) throw new UserError(`Stejný soubor už je nahraný jako ${dup.file_name} (rok ${dup.year}).`, 409);
  const path = `${ico}/${year}/${sha256.slice(0, 16)}.pdf`;
  return NextResponse.json(await createUploadUrl(path));
});
