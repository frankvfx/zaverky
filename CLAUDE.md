# Závěrky – analýza českých firem z účetních závěrek

Pracovní název projektu. Tento soubor je trvalý kontext pro Claude Code: čti ho na začátku každé práce.

## Proč projekt existuje

Uživatel řeší akvizice českých firem a naráží na dva konkrétní problémy:

1. **Analýza jedné firmy.** Dnes: ARES → justice.cz → Sbírka listin → ruční stahování PDF → listování nebo vkládání do Clauda. Chybí nástroj, který stáhne závěrky, zobrazí výkazy v jednotné podobě, srovná roky a spočítá ukazatele.
2. **Vyhledávání firem.** Chybí nástroj, který najde *všechny* firmy podle oboru, regionu, obratu a zisku.

Řešíme je v tomto pořadí. Pipeline pro problém 1 (stáhnout → vytěžit → zkontrolovat → uložit) je stejná, jakou později hromadně použije vyhledávač pro problém 2.

Aplikaci primárně používá sám uživatel. Komerční verze pro M&A poradce, fondy a banky přijde, až nástroj bude spolehlivě fungovat jemu.

## Fáze

| Fáze | Obsah | Stav |
| --- | --- | --- |
| 1 | Extrakce: PDF závěrky → strukturovaná data + automatická kontrola. Zadání: `docs/01-extrakce.md` | hotovo (bez golden setu na reálných datech) |
| 2 | Webová aplikace: vyhledání firmy (ARES), seznam listin, analýza, výkazy, ukazatele. Next.js + Ant Design + Supabase | **aktuální** (uživatel chce aplikaci s UI, ne CLI) |
| 3 | Vyhledávač: obor / region / počet zaměstnanců z otevřených dat ČSÚ, pak hromadné doplnění financí přes Batch API | později |

Plán dalších fází a hostingu: `docs/02-roadmap-a-hosting.md`. Na fázi 3 nesahej, dokud o to uživatel nepožádá.

## Technologie

- **Jazyk:** TypeScript všude (Node.js 22 LTS nebo novější). Jeden jazyk pro CLI i pozdější web.
- **Claude API:** oficiální SDK `@anthropic-ai/sdk`. PDF se posílá jako `document` blok. Strukturovaný výstup přes `output_config.format` s `type: "json_schema"` (starší `output_format` je zastaralé). Před psaním kódu si ověř aktuální podobu v dokumentaci: https://platform.claude.com/docs
- **Modely** (ověř aktuální názvy v dokumentaci):
  - `claude-sonnet-5-5` – výchozí model pro extrakci,
  - `claude-opus-5-5` – opakovaný pokus, když automatická kontrola selže,
  - `claude-haiku-5-5` – levné úlohy (např. rozpoznání, zda je PDF účetní závěrka).
- **Fáze 1 nemá databázi:** výsledky se ukládají jako JSON soubory do `data/`.
- **Fáze 2:** Next.js (App Router), Ant Design s tématem `minimal` (viz `docs/design/`), Supabase (Postgres + Storage), GitHub.

## Pravidla

- **Tajné údaje:** `ANTHROPIC_API_KEY` jen v `.env.local`. Nikdy necommitovat. `.env*` a `data/` patří do `.gitignore` od prvního commitu.
- **Šetrnost k justice.cz a ARES:** nejvýš 1 požadavek za sekundu, vlastní `User-Agent` s kontaktem, cache (co už je stažené, se znovu nestahuje). Při chybě 429/5xx exponenciální čekání, ne zahlcení.
- **Čísla:** interně ukládej částky v **celých Kč jako integer** (ne float). Jednotku z dokumentu (Kč / tis. Kč / mil. Kč) vždy zjisti a přepočti. Původní hodnotu a jednotku ulož také.
- **Kontroly dělá kód, ne model.** Claude čísla vytěží, účetní rovnice ověřuje deterministický TypeScript.
- **Nic tiše neopravuj.** Když kontrola selže, záznam dostane stav `k_revizi` a seznam chyb. Nikdy neupravuj čísla jen proto, aby rovnice „seděla“.
- **Sleduj náklady:** u každého volání API ulož počet tokenů a cenu. Na konci běhu vypiš součet.
- **Malé kroky:** po každém hotovém kroku krátké shrnutí pro uživatele a commit. Před větším rozhodnutím (nová závislost, změna schématu) se zeptej.
- **Osobní údaje:** z rejstříku nebereme víc údajů o fyzických osobách, než je pro analýzu nutné (GDPR).

## Konvence

- Kód, názvy proměnných a commity anglicky. Texty pro uživatele (CLI výstupy, později UI) česky.
- Formát čísel ve výstupech: `12 450 000` (mezera jako oddělovač tisíců), záporná čísla s pravým minus `−`.
- Datum ve výstupech `31.12.2025`.
- Struktura:
  ```
  src/
    schema/      # číselník řádků výkazů, typy, JSON schéma pro Clauda
    extract/     # volání Claude API, prompty (verzované)
    validate/    # účetní kontroly
    fetch/       # ARES + justice.cz (krok 1b)
    report/      # tabulky, ukazatele, export
    cli/         # vstupní body npm skriptů
  data/          # NEcommitovat: pdf/, extrakce/, cache/
  docs/
  ```

## Design (pro fázi 2)

UI se staví podle design systému **minimal**: `docs/design/README.md`; komponenty jsou v `src/minimal/` (import z `@/minimal`), ESLint pravidla hlídají zakázané komponenty (`npm run lint`). Stojí na Ant Design. Před jakoukoli prací na UI si přečti README celé, hlavně oddíl *Prompt pro AI* a *Co z Antu nepoužíváme*. Design system byl psaný pro fakturaci; pro výkazy platí jeho pravidla stejně (tabulka je hlavní komponenta, čísla vpravo, žádné dashboardy bez rozhodnutí).
