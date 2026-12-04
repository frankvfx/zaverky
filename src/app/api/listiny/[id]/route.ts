import { NextResponse } from "next/server";
import { deleteDocument, getDocument } from "@/server/repo";
import { handle, UserError } from "@/server/http";

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const doc = await getDocument((await ctx.params).id);
  if (!doc) throw new UserError("Listina neexistuje.", 404);
  await deleteDocument(doc);
  return NextResponse.json({ ok: true });
});
