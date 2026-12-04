/**
 * Číselník řádků výkazů podle vyhlášky č. 500/2002 Sb. (přílohy 1, 2 a 3),
 * ve znění účinném od 1. 1. 2016 (vyhláška č. 250/2015 Sb.) a pozdějších změn.
 *
 * Zdroj znění: přílohy vyhlášky, ověřeno 4. 12. 2026 proti úplnému znění na
 * businesscenter.podnikatel.cz/pravo/zakony/ucto-v2002-500/f2381513/.
 * Závěrky sestavené podle znění před rokem 2016 mají jiné členění (např. VZZ
 * s "Výkony" a "Obchodní marží"); takové řádky se namapují jen tam, kde
 * význam sedí, a extrakce si znění poznamená v metadatech.
 *
 * Kódy: prefix výkazu + označení s podtržítky.
 *   A_   aktiva           (A_B_II   = aktiva B.II.)
 *   P_   pasiva           (P_C_II_8 = pasiva C.II.8.)
 *   VD_  VZZ druhové      (VD_A_1 = A.1.; římské číslice s "R": VD_RIII_1 = III.1.)
 *   VU_  VZZ účelové      (stejně jako VD_)
 * Prefix "R" u římských číslic je nutný, protože ve VZZ je "I." jednou výnos
 * (římská I) a jednou náklad (písmeno I).
 */

export const SCHEMA_VERSION = "vyhl-500-2002-od-2016";

export type Statement = "aktiva" | "pasiva" | "vzz_druhove" | "vzz_ucelove";

export interface LineDef {
  code: string;
  /** Označení jako ve výkazu, např. "B.II." nebo "***" pro mezisoučty. */
  label: string;
  name: string;
  statement: Statement;
  /** Nadřízený řádek pro kontrolu součtů (null = nejvyšší úroveň / mezisoučet). */
  parent: string | null;
  /** Objevuje se i ve zkráceném rozsahu. */
  abridged: boolean;
  /** Klíčový řádek – přesnost se měří zvlášť. */
  key: boolean;
  /**
   * Znaménko pro součet do rodiče. +1 = přičítá se. Položky označené ve
   * vyhlášce (-) nebo (+/-) se uvádějí se znaménkem, jak jsou ve výkazu,
   * a přičítají se tak, jak jsou (kontrola tedy znaménko neotáčí).
   */
  sign: 1;
}

type Raw = [label: string, name: string, flags?: string];
// flags: "z" = zkrácený rozsah, "k" = klíčový řádek

const AKTIVA: Raw[] = [
  ["TOTAL", "AKTIVA CELKEM", "zk"],
  ["A.", "Pohledávky za upsaný základní kapitál", "z"],
  ["B.", "Stálá aktiva", "zk"],
  ["B.I.", "Dlouhodobý nehmotný majetek", "zk"],
  ["B.I.1.", "Nehmotné výsledky vývoje"],
  ["B.I.2.", "Ocenitelná práva"],
  ["B.I.2.1.", "Software"],
  ["B.I.2.2.", "Ostatní ocenitelná práva"],
  ["B.I.3.", "Goodwill"],
  ["B.I.4.", "Ostatní dlouhodobý nehmotný majetek"],
  ["B.I.5.", "Poskytnuté zálohy na dlouhodobý nehmotný majetek a nedokončený dlouhodobý nehmotný majetek"],
  ["B.I.5.1.", "Poskytnuté zálohy na dlouhodobý nehmotný majetek"],
  ["B.I.5.2.", "Nedokončený dlouhodobý nehmotný majetek"],
  ["B.II.", "Dlouhodobý hmotný majetek", "zk"],
  ["B.II.1.", "Pozemky a stavby"],
  ["B.II.1.1.", "Pozemky"],
  ["B.II.1.2.", "Stavby"],
  ["B.II.2.", "Hmotné movité věci a jejich soubory"],
  ["B.II.3.", "Oceňovací rozdíl k nabytému majetku"],
  ["B.II.4.", "Ostatní dlouhodobý hmotný majetek"],
  ["B.II.4.1.", "Pěstitelské celky trvalých porostů"],
  ["B.II.4.2.", "Dospělá zvířata a jejich skupiny"],
  ["B.II.4.3.", "Jiný dlouhodobý hmotný majetek"],
  ["B.II.5.", "Poskytnuté zálohy na dlouhodobý hmotný majetek a nedokončený dlouhodobý hmotný majetek"],
  ["B.II.5.1.", "Poskytnuté zálohy na dlouhodobý hmotný majetek"],
  ["B.II.5.2.", "Nedokončený dlouhodobý hmotný majetek"],
  ["B.III.", "Dlouhodobý finanční majetek", "zk"],
  ["B.III.1.", "Podíly - ovládaná nebo ovládající osoba"],
  ["B.III.2.", "Zápůjčky a úvěry - ovládaná nebo ovládající osoba"],
  ["B.III.3.", "Podíly - podstatný vliv"],
  ["B.III.4.", "Zápůjčky a úvěry - podstatný vliv"],
  ["B.III.5.", "Ostatní dlouhodobé cenné papíry a podíly"],
  ["B.III.6.", "Zápůjčky a úvěry - ostatní"],
  ["B.III.7.", "Ostatní dlouhodobý finanční majetek"],
  ["B.III.7.1.", "Jiný dlouhodobý finanční majetek"],
  ["B.III.7.2.", "Poskytnuté zálohy na dlouhodobý finanční majetek"],
  ["C.", "Oběžná aktiva", "zk"],
  ["C.I.", "Zásoby", "zk"],
  ["C.I.1.", "Materiál"],
  ["C.I.2.", "Nedokončená výroba a polotovary"],
  ["C.I.3.", "Výrobky a zboží"],
  ["C.I.3.1.", "Výrobky"],
  ["C.I.3.2.", "Zboží"],
  ["C.I.4.", "Mladá a ostatní zvířata a jejich skupiny"],
  ["C.I.5.", "Poskytnuté zálohy na zásoby"],
  ["C.II.", "Pohledávky", "zk"],
  ["C.II.1.", "Dlouhodobé pohledávky", "zk"],
  ["C.II.1.1.", "Pohledávky z obchodních vztahů"],
  ["C.II.1.2.", "Pohledávky - ovládaná nebo ovládající osoba"],
  ["C.II.1.3.", "Pohledávky - podstatný vliv"],
  ["C.II.1.4.", "Odložená daňová pohledávka"],
  ["C.II.1.5.", "Pohledávky - ostatní"],
  ["C.II.1.5.1.", "Pohledávky za společníky"],
  ["C.II.1.5.2.", "Dlouhodobé poskytnuté zálohy"],
  ["C.II.1.5.3.", "Dohadné účty aktivní"],
  ["C.II.1.5.4.", "Jiné pohledávky"],
  ["C.II.2.", "Krátkodobé pohledávky", "zk"],
  ["C.II.2.1.", "Pohledávky z obchodních vztahů"],
  ["C.II.2.2.", "Pohledávky - ovládaná nebo ovládající osoba"],
  ["C.II.2.3.", "Pohledávky - podstatný vliv"],
  ["C.II.2.4.", "Pohledávky - ostatní"],
  ["C.II.2.4.1.", "Pohledávky za společníky"],
  ["C.II.2.4.2.", "Sociální zabezpečení a zdravotní pojištění"],
  ["C.II.2.4.3.", "Stát - daňové pohledávky"],
  ["C.II.2.4.4.", "Krátkodobé poskytnuté zálohy"],
  ["C.II.2.4.5.", "Dohadné účty aktivní"],
  ["C.II.2.4.6.", "Jiné pohledávky"],
  ["C.II.3.", "Časové rozlišení aktiv", "z"],
  ["C.II.3.1.", "Náklady příštích období"],
  ["C.II.3.2.", "Komplexní náklady příštích období"],
  ["C.II.3.3.", "Příjmy příštích období"],
  ["C.III.", "Krátkodobý finanční majetek", "zk"],
  ["C.III.1.", "Podíly - ovládaná nebo ovládající osoba"],
  ["C.III.2.", "Ostatní krátkodobý finanční majetek"],
  ["C.IV.", "Peněžní prostředky", "zk"],
  ["C.IV.1.", "Peněžní prostředky v pokladně"],
  ["C.IV.2.", "Peněžní prostředky na účtech"],
  ["D.", "Časové rozlišení aktiv", "z"],
  ["D.1.", "Náklady příštích období"],
  ["D.2.", "Komplexní náklady příštích období"],
  ["D.3.", "Příjmy příštích období"],
];

const PASIVA: Raw[] = [
  ["TOTAL", "PASIVA CELKEM", "zk"],
  ["A.", "Vlastní kapitál", "zk"],
  ["A.I.", "Základní kapitál", "zk"],
  ["A.I.1.", "Základní kapitál"],
  ["A.I.2.", "Vlastní podíly (-)"],
  ["A.I.3.", "Změny základního kapitálu"],
  ["A.II.", "Ážio a kapitálové fondy", "z"],
  ["A.II.1.", "Ážio"],
  ["A.II.2.", "Kapitálové fondy"],
  ["A.II.2.1.", "Ostatní kapitálové fondy"],
  ["A.II.2.2.", "Oceňovací rozdíly z přecenění majetku a závazků (+/-)"],
  ["A.II.2.3.", "Oceňovací rozdíly z přecenění při přeměnách obchodních korporací (+/-)"],
  ["A.II.2.4.", "Rozdíly z přeměn obchodních korporací (+/-)"],
  ["A.II.2.5.", "Rozdíly z ocenění při přeměnách obchodních korporací (+/-)"],
  ["A.III.", "Fondy ze zisku", "z"],
  ["A.III.1.", "Ostatní rezervní fondy"],
  ["A.III.2.", "Statutární a ostatní fondy"],
  ["A.IV.", "Výsledek hospodaření minulých let (+/-)", "zk"],
  ["A.IV.1.", "Nerozdělený zisk nebo neuhrazená ztráta minulých let (+/-)"],
  ["A.IV.2.", "Jiný výsledek hospodaření minulých let (+/-)"],
  ["A.V.", "Výsledek hospodaření běžného účetního období (+/-)", "zk"],
  ["A.VI.", "Rozhodnuto o zálohové výplatě podílu na zisku (-)", "z"],
  ["B.+C.", "Cizí zdroje", "zk"],
  ["B.", "Rezervy", "zk"],
  ["B.1.", "Rezerva na důchody a podobné závazky"],
  ["B.2.", "Rezerva na daň z příjmů"],
  ["B.3.", "Rezervy podle zvláštních právních předpisů"],
  ["B.4.", "Ostatní rezervy"],
  ["C.", "Závazky", "zk"],
  ["C.I.", "Dlouhodobé závazky", "zk"],
  ["C.I.1.", "Vydané dluhopisy"],
  ["C.I.1.1.", "Vyměnitelné dluhopisy"],
  ["C.I.1.2.", "Ostatní dluhopisy"],
  ["C.I.2.", "Závazky k úvěrovým institucím", "k"],
  ["C.I.3.", "Dlouhodobé přijaté zálohy"],
  ["C.I.4.", "Závazky z obchodních vztahů"],
  ["C.I.5.", "Dlouhodobé směnky k úhradě"],
  ["C.I.6.", "Závazky - ovládaná nebo ovládající osoba"],
  ["C.I.7.", "Závazky - podstatný vliv"],
  ["C.I.8.", "Odložený daňový závazek"],
  ["C.I.9.", "Závazky - ostatní"],
  ["C.I.9.1.", "Závazky ke společníkům"],
  ["C.I.9.2.", "Dohadné účty pasivní"],
  ["C.I.9.3.", "Jiné závazky"],
  ["C.II.", "Krátkodobé závazky", "zk"],
  ["C.II.1.", "Vydané dluhopisy"],
  ["C.II.1.1.", "Vyměnitelné dluhopisy"],
  ["C.II.1.2.", "Ostatní dluhopisy"],
  ["C.II.2.", "Závazky k úvěrovým institucím", "k"],
  ["C.II.3.", "Krátkodobé přijaté zálohy"],
  ["C.II.4.", "Závazky z obchodních vztahů"],
  ["C.II.5.", "Krátkodobé směnky k úhradě"],
  ["C.II.6.", "Závazky - ovládaná nebo ovládající osoba"],
  ["C.II.7.", "Závazky - podstatný vliv"],
  ["C.II.8.", "Závazky ostatní"],
  ["C.II.8.1.", "Závazky ke společníkům"],
  ["C.II.8.2.", "Krátkodobé finanční výpomoci"],
  ["C.II.8.3.", "Závazky k zaměstnancům"],
  ["C.II.8.4.", "Závazky ze sociálního zabezpečení a zdravotního pojištění"],
  ["C.II.8.5.", "Stát - daňové závazky a dotace"],
  ["C.II.8.6.", "Dohadné účty pasivní"],
  ["C.II.8.7.", "Jiné závazky"],
  ["C.III.", "Časové rozlišení pasiv", "z"],
  ["C.III.1.", "Výdaje příštích období"],
  ["C.III.2.", "Výnosy příštích období"],
  ["D.", "Časové rozlišení pasiv", "z"],
  ["D.1.", "Výdaje příštích období"],
  ["D.2.", "Výnosy příštích období"],
];

// Mezisoučty VZZ mají ve vyhlášce hvězdičky; kódujeme je slovně.
const VZZ_DRUHOVE: Raw[] = [
  ["I.", "Tržby z prodeje výrobků a služeb", "zk"],
  ["II.", "Tržby za prodej zboží", "zk"],
  ["A.", "Výkonová spotřeba", "zk"],
  ["A.1.", "Náklady vynaložené na prodané zboží", "k"],
  ["A.2.", "Spotřeba materiálu a energie"],
  ["A.3.", "Služby"],
  ["B.", "Změna stavu zásob vlastní činnosti (+/-)", "zk"],
  ["C.", "Aktivace (-)", "zk"],
  ["D.", "Osobní náklady", "zk"],
  ["D.1.", "Mzdové náklady"],
  ["D.2.", "Náklady na sociální zabezpečení, zdravotní pojištění a ostatní náklady"],
  ["D.2.1.", "Náklady na sociální zabezpečení a zdravotní pojištění"],
  ["D.2.2.", "Ostatní náklady"],
  ["E.", "Úpravy hodnot v provozní oblasti", "zk"],
  ["E.1.", "Úpravy hodnot dlouhodobého nehmotného a hmotného majetku"],
  ["E.1.1.", "Úpravy hodnot dlouhodobého nehmotného a hmotného majetku - trvalé"],
  ["E.1.2.", "Úpravy hodnot dlouhodobého nehmotného a hmotného majetku - dočasné"],
  ["E.2.", "Úpravy hodnot zásob"],
  ["E.3.", "Úpravy hodnot pohledávek"],
  ["III.", "Ostatní provozní výnosy", "zk"],
  ["III.1.", "Tržby z prodaného dlouhodobého majetku"],
  ["III.2.", "Tržby z prodaného materiálu"],
  ["III.3.", "Jiné provozní výnosy"],
  ["F.", "Ostatní provozní náklady", "zk"],
  ["F.1.", "Zůstatková cena prodaného dlouhodobého majetku"],
  ["F.2.", "Prodaný materiál"],
  ["F.3.", "Daně a poplatky"],
  ["F.4.", "Rezervy v provozní oblasti a komplexní náklady příštích období"],
  ["F.5.", "Jiné provozní náklady"],
  ["PROV", "Provozní výsledek hospodaření (+/-)", "zk"],
  ["IV.", "Výnosy z dlouhodobého finančního majetku - podíly", "z"],
  ["IV.1.", "Výnosy z podílů - ovládaná nebo ovládající osoba"],
  ["IV.2.", "Ostatní výnosy z podílů"],
  ["G.", "Náklady vynaložené na prodané podíly", "z"],
  ["V.", "Výnosy z ostatního dlouhodobého finančního majetku", "z"],
  ["V.1.", "Výnosy z ostatního dlouhodobého finančního majetku - ovládaná nebo ovládající osoba"],
  ["V.2.", "Ostatní výnosy z ostatního dlouhodobého finančního majetku"],
  ["H.", "Náklady související s ostatním dlouhodobým finančním majetkem", "z"],
  ["VI.", "Výnosové úroky a podobné výnosy", "z"],
  ["VI.1.", "Výnosové úroky a podobné výnosy - ovládaná nebo ovládající osoba"],
  ["VI.2.", "Ostatní výnosové úroky a podobné výnosy"],
  ["I.n", "Úpravy hodnot a rezervy ve finanční oblasti", "z"],
  ["J.", "Nákladové úroky a podobné náklady", "zk"],
  ["J.1.", "Nákladové úroky a podobné náklady - ovládaná nebo ovládající osoba"],
  ["J.2.", "Ostatní nákladové úroky a podobné náklady"],
  ["VII.", "Ostatní finanční výnosy", "z"],
  ["K.", "Ostatní finanční náklady", "z"],
  ["FIN", "Finanční výsledek hospodaření (+/-)", "zk"],
  ["PRED", "Výsledek hospodaření před zdaněním (+/-)", "zk"],
  ["L.", "Daň z příjmů", "zk"],
  ["L.1.", "Daň z příjmů splatná"],
  ["L.2.", "Daň z příjmů odložená (+/-)"],
  ["PO", "Výsledek hospodaření po zdanění (+/-)", "zk"],
  ["M.", "Převod podílu na výsledku hospodaření společníkům (+/-)", "z"],
  ["UO", "Výsledek hospodaření za účetní období (+/-)", "zk"],
  ["OBRAT", "Čistý obrat za účetní období", "zk"],
];

const VZZ_UCELOVE: Raw[] = [
  ["I.", "Tržby z prodeje výrobků, zboží a služeb", "zk"],
  ["A.", "Náklady prodeje (včetně úprav hodnot)", "z"],
  ["HRUBY", "Hrubý zisk nebo ztráta", "z"],
  ["B.", "Odbytové náklady (včetně úprav hodnot)", "z"],
  ["C.", "Správní náklady (včetně úprav hodnot)", "z"],
  ["II.", "Ostatní provozní výnosy", "z"],
  ["D.", "Ostatní provozní náklady", "z"],
  ["PROV", "Provozní výsledek hospodaření (+/-)", "zk"],
  ["III.", "Výnosy z dlouhodobého finančního majetku - podíly", "z"],
  ["III.1.", "Výnosy z podílů - ovládaná nebo ovládající osoba"],
  ["III.2.", "Ostatní výnosy z podílů"],
  ["E.", "Náklady vynaložené na prodané podíly", "z"],
  ["IV.", "Výnosy z ostatního dlouhodobého finančního majetku", "z"],
  ["IV.1.", "Výnosy z ostatního dlouhodobého finančního majetku - ovládaná nebo ovládající osoba"],
  ["IV.2.", "Ostatní výnosy z ostatního dlouhodobého finančního majetku"],
  ["F.", "Náklady související s ostatním dlouhodobým finančním majetkem", "z"],
  ["V.", "Výnosové úroky a podobné výnosy", "z"],
  ["V.1.", "Výnosové úroky a podobné výnosy - ovládaná nebo ovládající osoba"],
  ["V.2.", "Ostatní výnosové úroky a podobné výnosy"],
  ["G.", "Úpravy hodnot a rezervy ve finanční oblasti", "z"],
  ["H.", "Nákladové úroky a podobné náklady", "zk"],
  ["H.1.", "Nákladové úroky a podobné náklady - ovládaná nebo ovládající osoba"],
  ["H.2.", "Ostatní nákladové úroky a podobné náklady"],
  ["VI.", "Ostatní finanční výnosy", "z"],
  ["I.n", "Ostatní finanční náklady", "z"],
  ["FIN", "Finanční výsledek hospodaření (+/-)", "zk"],
  ["PRED", "Výsledek hospodaření před zdaněním (+/-)", "zk"],
  ["J.", "Daň z příjmů", "zk"],
  ["J.1.", "Daň z příjmů splatná"],
  ["J.2.", "Daň z příjmů odložená (+/-)"],
  ["PO", "Výsledek hospodaření po zdanění (+/-)", "zk"],
  ["K.", "Převod podílu na výsledku hospodaření společníkům (+/-)", "z"],
  ["UO", "Výsledek hospodaření za účetní období (+/-)", "zk"],
  ["OBRAT", "Čistý obrat za účetní období", "zk"],
];

const SUBTOTAL_LABELS: Record<string, string> = {
  TOTAL: "",
  PROV: "***",
  FIN: "***",
  HRUBY: "***",
  PRED: "****",
  PO: "****",
  UO: "*****",
  OBRAT: "*",
};

const PREFIX: Record<Statement, string> = {
  aktiva: "A",
  pasiva: "P",
  vzz_druhove: "VD",
  vzz_ucelove: "VU",
};

const ROMAN = /^(I|II|III|IV|V|VI|VII)$/;

/** "B.II.1." -> ["B","II","1"]; "I.n" (písmeno I v nákladech) -> ["I"] jako písmeno. */
function labelToCode(statement: Statement, label: string): string {
  const prefix = PREFIX[statement];
  if (label in SUBTOTAL_LABELS) return `${prefix}_${label}`;
  if (label === "B.+C.") return `${prefix}_BC`;
  if (label === "I.n") return `${prefix}_I`;
  const parts = label.split(".").filter(Boolean);
  const isVzz = statement.startsWith("vzz");
  const coded = parts.map((p, i) => (isVzz && i === 0 && ROMAN.test(p) ? `R${p}` : p));
  return `${prefix}_${coded.join("_")}`;
}

function displayLabel(label: string): string {
  if (label in SUBTOTAL_LABELS) return SUBTOTAL_LABELS[label]!;
  if (label === "I.n") return "I.";
  return label;
}

function parentLabel(statement: Statement, label: string): string | null {
  if (label in SUBTOTAL_LABELS || label === "B.+C.") return null;
  if (label === "I.n") return null;
  const parts = label.split(".").filter(Boolean);
  if (parts.length > 1) return parts.slice(0, -1).join(".") + ".";
  // nejvyšší úroveň
  if (statement === "aktiva") return "TOTAL";
  if (statement === "pasiva") {
    if (label === "A." || label === "D.") return "TOTAL";
    if (label === "B." || label === "C.") return "B.+C.";
  }
  return null; // VZZ: vazby nejvyšší úrovně řeší vzorce ve validate/
}

function build(statement: Statement, rows: Raw[]): LineDef[] {
  return rows.map(([label, name, flags = ""]) => {
    let parent = parentLabel(statement, label);
    if (statement === "pasiva" && label === "B.+C.") parent = "TOTAL";
    return {
      code: labelToCode(statement, label),
      label: displayLabel(label),
      name,
      statement,
      parent: parent === null ? null : labelToCode(statement, parent),
      abridged: flags.includes("z"),
      key: flags.includes("k"),
      sign: 1 as const,
    };
  });
}

export const LINES: LineDef[] = [
  ...build("aktiva", AKTIVA),
  ...build("pasiva", PASIVA),
  ...build("vzz_druhove", VZZ_DRUHOVE),
  ...build("vzz_ucelove", VZZ_UCELOVE),
];

export const LINE_BY_CODE: ReadonlyMap<string, LineDef> = new Map(LINES.map((l) => [l.code, l]));

export const ALL_CODES: string[] = LINES.map((l) => l.code);

export function childrenOf(code: string): LineDef[] {
  return LINES.filter((l) => l.parent === code);
}

export function linesOf(statement: Statement): LineDef[] {
  return LINES.filter((l) => l.statement === statement);
}

/** Kódy používané ve vzorcích a ukazatelích (pojmenované pro čitelnost). */
export const C = {
  AKTIVA: "A_TOTAL",
  STALA: "A_B",
  DNM: "A_B_I",
  DHM: "A_B_II",
  DFM: "A_B_III",
  OBEZNA: "A_C",
  ZASOBY: "A_C_I",
  POHLEDAVKY: "A_C_II",
  POHL_DLOUHO: "A_C_II_1",
  POHL_KRATKO: "A_C_II_2",
  KFM: "A_C_III",
  PENIZE: "A_C_IV",
  PASIVA: "P_TOTAL",
  VK: "P_A",
  ZK: "P_A_I",
  VH_MINULE: "P_A_IV",
  VH_BEZNE: "P_A_V",
  CIZI: "P_BC",
  REZERVY: "P_B",
  ZAVAZKY: "P_C",
  ZAV_DLOUHO: "P_C_I",
  ZAV_KRATKO: "P_C_II",
  UVERY_DLOUHO: "P_C_I_2",
  UVERY_KRATKO: "P_C_II_2",
} as const;

export function isVzz(statement: Statement): boolean {
  return statement === "vzz_druhove" || statement === "vzz_ucelove";
}
