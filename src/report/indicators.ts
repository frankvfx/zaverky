/**
 * Základní ukazatele (krok 6). Když vstup chybí, ukazatel je null (zobrazí
 * se „–“), nikdy 0.
 */
import { C } from "../schema/radky.ts";
import type { YearColumn } from "./years.ts";

export interface IndicatorDef {
  id: string;
  name: string;
  kind: "czk" | "pct" | "ratio";
  note?: string;
}

export const INDICATORS: IndicatorDef[] = [
  { id: "trzby", name: "Tržby", kind: "czk", note: "tržby z prodeje výrobků a služeb + tržby za prodej zboží" },
  { id: "pridana_hodnota", name: "Přidaná hodnota", kind: "czk", note: "I + II − výkonová spotřeba − změna stavu zásob − aktivace; jen druhové členění" },
  { id: "ebit", name: "EBIT ≈ provozní VH", kind: "czk" },
  { id: "ebitda", name: "EBITDA (přibližně)", kind: "czk", note: "provozní VH + úpravy hodnot v provozní oblasti; úpravy hodnot obsahují i opravné položky, nejen odpisy" },
  { id: "cisty_zisk", name: "Čistý zisk", kind: "czk", note: "výsledek hospodaření za účetní období" },
  { id: "marze_ebitda", name: "Marže EBITDA", kind: "pct" },
  { id: "cista_marze", name: "Čistá marže", kind: "pct" },
  { id: "rust_trzeb", name: "Meziroční růst tržeb", kind: "pct" },
  { id: "vk_aktiva", name: "Vlastní kapitál / aktiva", kind: "pct" },
  { id: "cisty_dluh", name: "Čistý dluh ≈ úvěry − peníze", kind: "czk", note: "závazky k úvěrovým institucím (dlouhodobé + krátkodobé) − peněžní prostředky" },
  { id: "likvidita", name: "Běžná likvidita", kind: "ratio", note: "oběžná aktiva / krátkodobé závazky" },
  { id: "roe", name: "ROE", kind: "pct", note: "čistý zisk / vlastní kapitál ke konci období" },
];

type V = number | null;

function get(col: YearColumn, code: string): V {
  return col.values.get(code) ?? null;
}

/** Součet řádků výsledovky: chybějící řádek = 0, ale jen když výsledovka v dokumentu je. */
function plSum(col: YearColumn, codes: string[]): V {
  if (!col.hasPl) return null;
  const present = codes.map((c) => get(col, c));
  if (present.every((v) => v === null)) {
    // výsledovka je, ale ani jeden řádek: v plném rozsahu = 0, ve zkráceném nevíme
    return col.meta?.scope === "plny" ? 0 : null;
  }
  return present.reduce<number>((s, v) => s + (v ?? 0), 0);
}

function div(a: V, b: V): V {
  if (a === null || b === null || b === 0) return null;
  return a / b;
}

export function computeIndicators(cols: YearColumn[]): Map<number, Record<string, V>> {
  const out = new Map<number, Record<string, V>>();
  for (const col of cols) {
    const druhove = [...col.values.keys()].some((c) => c.startsWith("VD_"));
    const ucelove = [...col.values.keys()].some((c) => c.startsWith("VU_"));
    const P = druhove ? "VD" : "VU";

    const trzby = druhove ? plSum(col, ["VD_RI", "VD_RII"]) : ucelove ? plSum(col, ["VU_RI"]) : null;

    let pridana: V = null;
    if (druhove && col.hasPl) {
      const i = get(col, "VD_RI") ?? 0;
      const ii = get(col, "VD_RII") ?? 0;
      const a = get(col, "VD_A");
      const b = get(col, "VD_B") ?? 0;
      // Aktivace se podle vyhlášky uvádí záporně; některé dokumenty ji tisknou
      // kladně (viz varování AKTIVACE_ZNAMENKO). Aktivace vždy snižuje náklady.
      const c = -Math.abs(get(col, "VD_C") ?? 0);
      pridana = a === null ? null : i + ii - a - b - c;
    }

    const ebit = druhove || ucelove ? get(col, `${P}_PROV`) : null;
    const upravy = druhove ? plSum(col, ["VD_E"]) : null;
    const ebitda = ebit !== null && upravy !== null ? ebit + upravy : null;
    const zisk = druhove || ucelove ? get(col, `${P}_UO`) : null;

    const vk = get(col, C.VK);
    const aktiva = get(col, C.AKTIVA);

    const full = col.meta?.scope === "plny";
    const uvD = get(col, C.UVERY_DLOUHO);
    const uvK = get(col, C.UVERY_KRATKO);
    const penize = get(col, C.PENIZE);
    let dluh: V = null;
    if (penize !== null && (uvD !== null || uvK !== null || full)) {
      // v plném rozsahu nevyplněný řádek úvěrů = 0; ve zkráceném rozsahu úvěry nejsou vidět
      dluh = (uvD ?? 0) + (uvK ?? 0) - penize;
    }

    out.set(col.year, {
      trzby,
      pridana_hodnota: pridana,
      ebit,
      ebitda,
      cisty_zisk: zisk,
      marze_ebitda: div(ebitda, trzby),
      cista_marze: div(zisk, trzby),
      rust_trzeb: null,
      vk_aktiva: div(vk, aktiva),
      cisty_dluh: dluh,
      likvidita: div(get(col, C.OBEZNA), get(col, C.ZAV_KRATKO)),
      roe: vk !== null && vk > 0 ? div(zisk, vk) : null,
    });
  }
  // meziroční růst jen mezi sousedními roky
  for (const col of cols) {
    const cur = out.get(col.year);
    const prev = out.get(col.year - 1);
    const t1 = cur?.trzby ?? null;
    const t0 = prev?.trzby ?? null;
    if (cur && t1 !== null && t0 !== null && t0 > 0) {
      cur.rust_trzeb = t1 / t0 - 1;
    }
  }
  return out;
}
