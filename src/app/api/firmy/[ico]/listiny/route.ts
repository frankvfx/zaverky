import { NextResponse } from "next/server";
import { findDocumentBySha, insertDocument } from "@/server/repo";
import { handle, UserError, validIco } from "@/server/http";

/** Krok 2 nahrání: zápis listiny po úspěšném nahrání souboru. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ ico: string }> }) => {
  const ico = validIco((await ctx.params).ico);
  const b = (await req.json()) as { year: number; sha256: string; fileName: string; bytes: number; path: string };
  if (!b.path?.startsWith(`${ico}/`)) throw new UserError("Chybná cesta souboru.");
  if (await findDocumentBySha(ico, b.sha256)) throw new UserError("Stejný soubor už je nahraný.", 409);
  const doc = await insertDocument({
    ico,
    year: b.year,
    file_name: String(b.fileName).slice(0, 200),
    sha256: b.sha256,
    bytes: Number(b.bytes),
    storage_path: b.path,
  });
  return NextResponse.json({ document: doc });
});
