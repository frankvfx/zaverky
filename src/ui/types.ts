import type { ExtractionStatus } from "./extraction-status";

export interface DocItem {
  id: string;
  year: number;
  file_name: string;
  bytes: number;
  created_at: string;
  url: string | null;
  extraction: {
    id: string;
    status: ExtractionStatus;
    errors: number;
    attempts: number;
    cost_usd: number;
    error: string | null;
    /** Čísla z datového souboru (XML), bez volání Clauda. */
    fromData?: boolean;
  } | null;
}

export interface CompanyInfo {
  ico: string;
  name: string;
  legal_form: string | null;
  address: string | null;
  nace: string[];
}
