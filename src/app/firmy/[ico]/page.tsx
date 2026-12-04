import { notFound } from "next/navigation";
import { aresGet } from "@/server/ares";
import { getCompany, latestExtractions, listDocuments, signedPdfUrls, upsertCompany } from "@/server/repo";
import { CompanyPage } from "@/ui/pages/CompanyPage";
import type { CompanyInfo, DocItem } from "@/ui/types";

export const dynamic = "force-dynamic";

export default async function Company({ params }: { params: Promise<{ ico: string }> }) {
  const { ico } = await params;
  if (!/^\d{8}$/.test(ico)) notFound();
  try {
    let company = await getCompany(ico);
    if (!company) {
      const s = await aresGet(ico);
      if (!s) notFound();
      await upsertCompany(s);
      company = await getCompany(ico);
      if (!company) notFound();
    }
    const [docs, ex] = await Promise.all([listDocuments(ico), latestExtractions(ico)]);
    const urls = await signedPdfUrls(docs.map((d) => d.storage_path));
    const items: DocItem[] = docs.map((d) => {
      const e = ex.get(d.id);
      return {
        id: d.id,
        year: d.year,
        file_name: d.file_name,
        bytes: d.bytes,
        created_at: d.created_at,
        url: urls[d.storage_path] ?? null,
        extraction: e
          ? {
              id: e.id,
              status: e.status,
              errors: (e.record?.issues ?? []).filter((i) => i.severity === "chyba").length,
              attempts: e.attempts?.length ?? 0,
              cost_usd: Number(e.cost_usd),
              error: e.error,
              fromData: !!e.record && (e.attempts?.length ?? 0) === 0,
            }
          : null,
      };
    });
    const info: CompanyInfo = { ico, name: company.name, legal_form: company.legal_form, address: company.address, nace: company.nace };
    return <CompanyPage company={info} documents={items} loadError={null} />;
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_")) throw e;
    return <CompanyPage company={{ ico, name: `IČO ${ico}`, legal_form: null, address: null, nace: [] }} documents={[]} loadError={(e as Error).message} />;
  }
}
