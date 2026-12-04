import { NextResponse } from "next/server";
import { aresSearch } from "@/server/ares";
import { handle, UserError } from "@/server/http";

export const GET = handle(async (req: Request) => {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 3 && !/^\d+$/.test(q)) throw new UserError("Zadejte aspoň 3 znaky názvu nebo IČO.");
  return NextResponse.json({ results: await aresSearch(q) });
});
