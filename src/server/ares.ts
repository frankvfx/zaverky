import "server-only";
import { env } from "./env";

/**
 * ARES REST API (otevřené, bez klíče). Bereme jen údaje potřebné pro analýzu,
 * žádné údaje o fyzických osobách (GDPR). Odpovědi Next cachuje 1 den.
 */
const BASE = "https://ares.gov.cz/ekonomicke-subjekty-v-be/rest";

export interface AresSubject {
  ico: string;
  obchodniJmeno: string;
  pravniForma: string | null;
  sidlo: string | null;
  datumVzniku: string | null;
  czNace: string[];
}

/** Nejčastější právní formy (číselník ARES „PravniForma“). */
const LEGAL_FORMS: Record<string, string> = {
  "101": "Fyzická osoba podnikající",
  "111": "Veřejná obchodní společnost",
  "112": "Společnost s ručením omezeným",
  "113": "Komanditní společnost",
  "121": "Akciová společnost",
  "141": "Obecně prospěšná společnost",
  "205": "Družstvo",
  "301": "Státní podnik",
  "331": "Příspěvková organizace",
  "706": "Spolek",
  "932": "Evropská společnost",
};

export function legalFormName(code: string | null | undefined): string | null {
  if (!code) return null;
  return LEGAL_FORMS[code] ?? `Právní forma ${code}`;
}

function headers(): HeadersInit {
  const contact = env.contact();
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    "User-Agent": `zaverky/0.2 (analyza ucetnich zaverek${contact ? `; kontakt: ${contact}` : ""})`,
  };
}

interface AresRaw {
  ico?: string;
  obchodniJmeno?: string;
  pravniForma?: string;
  sidlo?: { textovaAdresa?: string };
  datumVzniku?: string;
  czNace?: unknown[];
}

function map(j: AresRaw): AresSubject {
  return {
    ico: String(j.ico ?? ""),
    obchodniJmeno: String(j.obchodniJmeno ?? ""),
    pravniForma: legalFormName(j.pravniForma),
    sidlo: j.sidlo?.textovaAdresa ?? null,
    datumVzniku: j.datumVzniku ?? null,
    czNace: Array.isArray(j.czNace) ? j.czNace.map(String) : [],
  };
}

export class AresError extends Error {}

export async function aresGet(ico: string): Promise<AresSubject | null> {
  const res = await fetch(`${BASE}/ekonomicke-subjekty/${ico}`, { headers: headers(), next: { revalidate: 86400 } });
  if (res.status === 404) return null;
  if (!res.ok) throw new AresError(`ARES odpověděl chybou ${res.status}.`);
  return map((await res.json()) as AresRaw);
}

export async function aresSearch(q: string): Promise<AresSubject[]> {
  const t = q.trim();
  const digits = t.replace(/\s/g, "");
  if (/^\d{1,8}$/.test(digits)) {
    const s = await aresGet(digits.padStart(8, "0"));
    return s ? [s] : [];
  }
  const res = await fetch(`${BASE}/ekonomicke-subjekty/vyhledat`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ obchodniJmeno: t, start: 0, pocet: 50 }),
    next: { revalidate: 86400 },
  });
  if (!res.ok) throw new AresError(`ARES odpověděl chybou ${res.status}.`);
  const j = (await res.json()) as { ekonomickeSubjekty?: AresRaw[] };
  return (j.ekonomickeSubjekty ?? []).map(map);
}
