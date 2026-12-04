import { extractionsForReview, signedPdfUrls } from "@/server/repo";
import { ReviewPage, type ReviewRow } from "@/ui/pages/ReviewPage";

export const dynamic = "force-dynamic";

export default async function Review() {
  try {
    const exs = await extractionsForReview();
    const urls = await signedPdfUrls([...new Set(exs.map((e) => e.storage_path))]);
    const rows: ReviewRow[] = [];
    for (const e of exs) {
      const url = urls[e.storage_path] ?? null;
      if (e.status === "selhalo" || !e.record) {
        rows.push({ key: e.id, ico: e.ico, company: e.company, year: e.year, check: "Analýza selhala", message: e.error ?? "Neznámá chyba.", page: null, url });
        continue;
      }
      e.record.issues
        .filter((i) => i.severity === "chyba")
        .forEach((i, n) =>
          rows.push({ key: `${e.id}-${n}`, ico: e.ico, company: e.company, year: e.year, check: i.code, message: i.message, page: i.pages?.[0] ?? null, url }),
        );
    }
    return <ReviewPage rows={rows} loadError={null} />;
  } catch (e) {
    return <ReviewPage rows={[]} loadError={(e as Error).message} />;
  }
}
