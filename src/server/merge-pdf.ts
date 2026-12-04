import "server-only";
import { PDFDocument } from "pdf-lib";

/** Spojí několik PDF (např. rozvahu a výkaz zisku a ztráty) do jednoho. */
export async function mergePdfs(parts: Buffer[]): Promise<Buffer> {
  if (parts.length === 1) return parts[0];
  const out = await PDFDocument.create();
  for (const p of parts) {
    const src = await PDFDocument.load(p, { ignoreEncryption: true });
    const pages = await out.copyPages(src, src.getPageIndices());
    for (const pg of pages) out.addPage(pg);
  }
  return Buffer.from(await out.save());
}
