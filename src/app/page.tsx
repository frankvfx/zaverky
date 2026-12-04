import { listCompanies, type CompanyListItem } from "@/server/repo";
import { CompaniesPage } from "@/ui/pages/CompaniesPage";

export const dynamic = "force-dynamic";

export default async function Home() {
  let companies: CompanyListItem[] = [];
  let error: string | null = null;
  try {
    companies = await listCompanies();
  } catch (e) {
    error = (e as Error).message;
  }
  return <CompaniesPage companies={companies} loadError={error} />;
}
