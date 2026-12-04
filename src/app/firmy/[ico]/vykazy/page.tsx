import { notFound } from "next/navigation";
import { getCompany, recordsForCompany, signedPdfUrls } from "@/server/repo";
import { StatementsPage, type SlimRecord } from "@/ui/pages/StatementsPage";

export const dynamic = "force-dynamic";

export default async function Statements({ params }: { params: Promise<{ ico: string }> }) {
  const { ico } = await params;
  if (!/^\d{8}$/.test(ico)) notFound();
  try {
    const company = await getCompany(ico);
    if (!company) notFound();
    const recs = await recordsForCompany(ico);
    const urls = await signedPdfUrls(recs.map((r) => r.doc.storage_path));
    // Do prohlížeče posíláme jen to, co obrazovka potřebuje (bez surových odpovědí modelu).
    const slim: SlimRecord[] = recs
      .filter((r) => r.record.status !== "chyba_dokumentu")
      .map(({ record, doc }) => ({
        year: record.year,
        status: record.status,
        meta: record.meta,
        rows: record.rows,
        errors: record.issues.filter((i) => i.severity === "chyba").length,
        url: urls[doc.storage_path] ?? null,
      }));
    return <StatementsPage ico={ico} name={company.name} records={slim} loadError={null} />;
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_")) throw e;
    return <StatementsPage ico={ico} name={`IČO ${ico}`} records={[]} loadError={(e as Error).message} />;
  }
}
