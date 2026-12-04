# Fáze 1: Extrakce účetních závěrek

## Cíl

Z PDF účetní závěrky ze Sbírky listin dostat **spolehlivě** strukturovaná data rozvahy a výkazu zisku a ztráty a u každého výsledku **vědět, jak moc mu věřit**.

Celý projekt stojí na této části. Když bude extrakce spolehlivá, zbytek je běžné programování. Proto ji děláme první a pořádně ji měříme.

Ve fázi 1 **neděláme**: UI, databázi, přihlašování ani nasazení na server. Všechno běží lokálně z příkazové řádky.

## Vstup

Uživatel ručně stáhne 10–20 PDF do `data/vzorky/`. Kvůli robustnosti má sada obsahovat různé typy:

- velká a.s. s auditem, plný rozsah (často jako součást výroční zprávy, 30+ stran),
- malá s.r.o., zkrácený rozsah (jen agregované řádky, výsledovka může chybět),
- naskenovaný dokument bez textové vrstvy,
- textové PDF z účetního softwaru nebo předané přes finanční úřad,
- výsledovka v **účelovém** členění (většina firem má druhové),
- částky v Kč i v tisících Kč,
- aspoň jedna firma se třemi po sobě jdoucími roky (pro křížovou kontrolu let).

Pojmenování: `data/vzorky/<ICO>_<rok>.pdf`. Když něco z toho chybí, řekni uživateli, jaký typ dokumentu ještě dodat.

## Kroky

### Krok 0: Založení projektu

- `git init`, `.gitignore` (`node_modules`, `.env*`, `data/`), `package.json`, TypeScript, `tsx` pro spouštění skriptů.
- `.env.example` s `ANTHROPIC_API_KEY=` (bez hodnoty). Uživatel si vytvoří `.env.local` sám.
- Npm skripty z této specifikace (`extract`, `validate`, `eval`, `tabulka`, později `fetch`).
- Commit.

### Krok 1: Schéma a číselník řádků

Vytvoř `src/schema/radky.ts`: číselník řádků podle **aktuálního znění vyhlášky č. 500/2002 Sb.** (příloha s rozvahou, příloha s výkazem zisku a ztráty v druhovém členění, a účelové členění). Každý řádek má:

- stabilní interní kód (např. `A_B_II` pro aktiva B.II.),
- označení, jak je ve výkazu (`B.II.`),
- český název,
- výkaz (`aktiva` / `pasiva` / `vzz_druhove` / `vzz_ucelove`),
- rodiče v hierarchii (pro kontrolu součtů),
- příznak, zda se objevuje i ve zkráceném rozsahu.

Minimálně musí číselník spolehlivě pokrýt tyto klíčové řádky (zbytek doplň podle vyhlášky):

- **Aktiva:** Aktiva celkem; Stálá aktiva; Dlouhodobý nehmotný majetek; Dlouhodobý hmotný majetek; Dlouhodobý finanční majetek; Oběžná aktiva; Zásoby; Pohledávky (dlouhodobé, krátkodobé); Krátkodobý finanční majetek; Peněžní prostředky.
- **Pasiva:** Pasiva celkem; Vlastní kapitál; Základní kapitál; Výsledek hospodaření minulých let; Výsledek hospodaření běžného účetního období; Cizí zdroje; Rezervy; Závazky (dlouhodobé, krátkodobé) a v nich závazky k úvěrovým institucím.
- **Výsledovka (druhové):** Tržby z prodeje výrobků a služeb; Tržby za prodej zboží; Výkonová spotřeba (vč. nákladů na prodané zboží); Změna stavu zásob vlastní činnosti; Aktivace; Osobní náklady; Úpravy hodnot v provozní oblasti; Ostatní provozní výnosy a náklady; Provozní výsledek hospodaření; Nákladové úroky; Finanční výsledek hospodaření; Výsledek hospodaření před zdaněním; Daň z příjmů; Výsledek hospodaření po zdanění; Výsledek hospodaření za účetní období; Čistý obrat.

Čísla řádků a označení ověř přímo ve vyhlášce, nespoléhej na paměť. Struktura se v minulosti měnila (velká změna od roku 2016), starší závěrky mohou mít jiné členění: zaznamenej, ze kterého znění vychází.

**Výstup z Clauda (JSON schéma):** strukturované výstupy mají limity, mimo jiné nejvýš 24 nepovinných parametrů a 16 parametrů s více typy (`anyOf`, např. `number | null`). Schéma s jedním polem na každý řádek výkazu by limity překročilo. Proto výkaz vracej jako **pole řádků**:

```ts
type ExtractedRow = {
  statement: "aktiva" | "pasiva" | "vzz";
  code: string;          // interní kód z číselníku (enum)
  label_in_doc: string;  // označení, jak je v dokumentu, např. "B.II."
  current_gross: number | null; // aktiva: brutto běžného období
  current_adj: number | null;   // aktiva: korekce
  current: number | null;       // netto běžného období / hodnota VZZ
  previous: number | null;      // netto minulého období / VZZ minulé období
  page: number;                 // strana v PDF
};
```

Plus metadata dokumentu: IČO, název, rozvahový den, období od–do, **jednotka** (Kč / tis. Kč / mil. Kč), rozsah (plný / zkrácený), členění výsledovky (druhové / účelové / chybí), zda je přiložena zpráva auditora a s jakým výrokem, průměrný počet zaměstnanců (pokud je v příloze), strany, kde jsou rozvaha a výsledovka.

Řádky, které v dokumentu nejsou, Claude **nevrací** (nevymýšlí nuly).

### Krok 2: Extrakce

`npm run extract -- data/vzorky/<soubor>.pdf` (a varianta pro celou složku).

- PDF posílej jako `document` blok. Každá strana se převádí na obrázek plus text: přibližně 1 500–3 000 textových tokenů a nejvýš 1 568 obrazových tokenů na stranu. Pro fázi 1 posílej celé PDF. Optimalizaci (poslat jen strany s výkazy) uděláme až po změření přesnosti.
- Prompt drž v `src/extract/prompts/` s číslem verze (`v1.md`, `v2.md` …). Verze promptu a model se ukládají ke každému výsledku.
- Prompt Claudovi předá: číselník kódů (kód, označení, název), pravidla (opsat čísla přesně, jak jsou, včetně znaménka; nepočítat, nedopočítávat; uvést jednotku; u každého řádku stranu) a postup u více výkazů v jednom PDF (vzít ten, který patří k rozvahovému dni dokumentu, nekonsolidovaný, pokud není řečeno jinak).
- Ulož do `data/extrakce/<ICO>/<rok>.json`: vstupní soubor + jeho SHA-256, model, verze promptu, čas, tokeny, cena v USD, surová odpověď, normalizované řádky v celých Kč, výsledek kontrol, stav.

### Krok 3: Automatické kontroly

`src/validate/` – čistý TypeScript, žádné volání modelu. Tolerance kvůli zaokrouhlování: ±2 jednotky dokumentu (při tis. Kč tedy ±2 000 Kč).

1. Aktiva celkem = pasiva celkem (běžné i minulé období).
2. Součet podřízených řádků = nadřízený řádek (podle hierarchie číselníku).
3. Aktiva: netto = brutto − korekce.
4. Výsledek hospodaření běžného období v pasivech = výsledek hospodaření za účetní období ve výsledovce.
5. Výsledek před zdaněním − daň = výsledek po zdanění.
6. Provozní výsledek = výnosy − náklady provozní oblasti podle vzorce z vyhlášky.
7. Věrohodnost: aktiva netto nejsou záporná; jednotka sedí s velikostí firmy (např. aktiva celkem 1 234 při jednotce Kč u a.s. s auditem je podezřelé).

Každá chyba má kód, popis a dotčené řádky.

**Postup při selhání:**

1. Když kontroly selžou, zopakuj extrakci s `claude-opus-5-5` a do promptu přidej seznam selhaných kontrol („tyto rovnice nesedí, zkontroluj řádky X, Y na straně N“).
2. Když selžou znovu, stav `k_revizi`. Žádné další pokusy, žádné ruční „dorovnání“.

Stavy: `ok` / `ok_po_opakovani` / `k_revizi` / `chyba_dokumentu` (např. PDF není závěrka).

### Krok 4: Křížová kontrola mezi roky

Každá závěrka obsahuje i sloupec minulého období. Sloupec „minulé období“ v závěrce roku N má souhlasit se sloupcem „běžné období“ v závěrce roku N−1. Jde o silnou nezávislou kontrolu, protože jde o dvě různé extrakce dvou různých dokumentů.

Neshody vypiš jako varování (ne chybu): mohou vzniknout i oprávněně, třeba přepracováním srovnatelného období.

### Krok 5: Měření přesnosti (golden set)

Tohle je nejdůležitější výstup fáze 1.

1. Pro 5 vybraných závěrek připrav CSV šablonu (`data/golden/<ICO>_<rok>.csv`: kód, název, běžné, minulé) předvyplněnou extrakcí.
2. Uživatel hodnoty ručně zkontroluje proti PDF a opraví.
3. `npm run eval` porovná všechny extrakce s golden setem a vypíše:
   - přesnost po řádcích (přesná shoda v celých Kč),
   - přesnost u klíčových řádků zvlášť,
   - hlavně **tiché chyby**: chybná čísla, která automatické kontroly nezachytily.

Cíl: klíčové řádky ≥ 99 % přesně a **nula tichých chyb**. Tichá chyba je horší než `k_revizi`, protože jí uživatel uvěří.

### Krok 6: Tabulka pro kontrolu očima

`npm run tabulka -- <ICO>` vypíše výkazy firmy jako řádky × roky do terminálu a uloží CSV.

Pod výkazy základní ukazatele:

- Tržby = tržby z prodeje výrobků a služeb + tržby za prodej zboží
- Přidaná hodnota (podle vzorce vyhlášky)
- EBIT ≈ provozní výsledek hospodaření
- EBITDA ≈ provozní výsledek + úpravy hodnot v provozní oblasti. Pozor: úpravy hodnot obsahují vedle odpisů i opravné položky, takže je to jen přiblížení; ve výstupu to tak označ.
- Čistý zisk = výsledek hospodaření za účetní období
- Marže EBITDA a čistá marže (% z tržeb)
- Meziroční růst tržeb
- Vlastní kapitál / aktiva
- Čistý dluh ≈ závazky k úvěrovým institucím − peněžní prostředky (jen pokud jsou řádky k dispozici)
- Běžná likvidita = oběžná aktiva / krátkodobé závazky
- ROE = čistý zisk / vlastní kapitál

Když vstup chybí (např. zkrácený rozsah bez výsledovky), ukazatel je `–`, nikdy 0.

### Krok 1b: Stahování z justice.cz (až po krocích 1–6)

`npm run fetch -- <ICO>`:

1. Základní údaje z ARES REST API (otevřené, bez klíče): `https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/<ICO>`.
2. Najít subjekt na `or.justice.cz` a jeho Sbírku listin.
3. Ze seznamu listin vybrat účetní závěrky a výroční zprávy, stáhnout PDF do `data/pdf/<ICO>/`.

Strukturu stránek or.justice.cz **nejdřív prozkoumej** (stáhni HTML jedné firmy a podívej se na odkazy). URL neodhaduj. Dodržuj pravidla šetrnosti z `CLAUDE.md`. Nové PDF se pozná podle SHA-256; co už je stažené, se znovu nestahuje.

## Hotovo, když

- [ ] `npm run extract` zpracuje celou složku vzorků a u každého souboru uloží výsledek se stavem.
- [ ] Kontroly z kroku 3 a 4 běží a hlásí srozumitelné chyby.
- [ ] Golden set 5 závěrek je ověřený uživatelem a `npm run eval` ukazuje přesnost a tiché chyby.
- [ ] `npm run tabulka` ukáže firmu přes roky včetně ukazatelů.
- [ ] Je známá průměrná cena za jednu závěrku (tokeny i USD) pro Sonnet i Opus.
- [ ] Krátký záznam v `docs/vysledky-faze-1.md`: co funguje, kde extrakce chybuje, doporučení pro fázi 2.
