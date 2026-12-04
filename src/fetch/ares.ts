import { politeGet } from "./http.ts";

/** Jen údaje potřebné pro analýzu (bez údajů o fyzických osobách). */
export interface AresSubject {
  ico: string;
  obchodniJmeno: string;
  pravniForma: string | null;
  sidlo: string | null;
  datumVzniku: string | null;
  czNace: string[];
}

export async function aresSubject(ico: string): Promise<AresSubject> {
  if (!/^\d{8}$/.test(ico)) throw new Error(`IČO musí mít 8 číslic: ${ico}`);
  const url = `https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/${ico}`;
  const j = JSON.parse((await politeGet(url, { accept: "application/json" })).toString("utf8")) as Record<string, any>;
  return {
    ico: j.ico ?? ico,
    obchodniJmeno: j.obchodniJmeno ?? "",
    pravniForma: j.pravniForma ?? null,
    sidlo: j.sidlo?.textovaAdresa ?? null,
    datumVzniku: j.datumVzniku ?? null,
    czNace: Array.isArray(j.czNace) ? j.czNace : [],
  };
}
