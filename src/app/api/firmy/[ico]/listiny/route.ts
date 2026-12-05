import { NextResponse } from "next/server";
import { findDocumentBySha, getCompany, insertDocument } from "@/server/repo";
import { handle, UserError, validIco } from "@/server/http";

/** Krok 2 nahrání: zápis listiny po úspěšném nahrání souboru. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ ico: string }> }) => {
  const ico = validIco((await ctx.params).ico);
  const b = (await req.json()) as { year?: unknown; sha256?: unknown; fileName?: unknown; bytes?: unknown; path?: unknown };
  const year = b.year;
  const sha256 = b.sha256;
  if (typeof year !== "number" || !Number.isInteger(year) || year < 1990 || year > 2100) throw new UserError("Rok musí být mezi 1990 a 2100.");
  if (typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) throw new UserError("Chybný otisk souboru.");
  // Cestu určuje server stejně jako v kroku 1; klient nesmí ukázat na cizí soubor v úložišti.
  const path = `${ico}/${year}/${sha256.slice(0, 16)}.pdf`;
  if (b.path !== undefined && b.path !== path) throw new UserError("Chybná cesta souboru.");
  const bytes = Number(b.bytes);
  if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new UserError("Chybná velikost souboru.");
  if (!(await getCompany(ico))) throw new UserError("Firma není uložená. Otevřete ji nejdřív z vyhledávání.", 404);
  if (await findDocumentBySha(ico, sha256)) throw new UserError("Stejný soubor už je nahraný.", 409);
  const doc = await insertDocument({
    ico,
    year,
    file_name: String(b.fileName ?? "zaverka.pdf").slice(0, 200),
    sha256,
    bytes,
    storage_path: path,
  });
  return NextResponse.json({ document: doc });
});
