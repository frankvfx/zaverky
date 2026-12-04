# Závěrky – fáze 1: extrakce účetních závěrek

CLI, které z PDF účetní závěrky (Sbírka listin) vytěží rozvahu a výkaz zisku a ztráty přes Claude API, deterministicky je zkontroluje a u každého výsledku řekne, jak moc mu věřit. Zadání: [`docs/01-extrakce.md`](docs/01-extrakce.md), pravidla projektu: [`CLAUDE.md`](CLAUDE.md).

## Instalace

```bash
npm install
cp .env.example .env.local   # doplňte ANTHROPIC_API_KEY (nebo se přihlaste: ant auth login)
npm test                     # 26 testů na syntetických datech, bez volání API
```

Node.js 22+.

## Použití

| Příkaz | Co dělá |
| --- | --- |
| `npm run extract` | Vytěží všechna PDF v `data/vzorky/` (pojmenování `<IČO>_<rok>.pdf`). Výsledek: `data/extrakce/<IČO>/<rok>.json`. Už vytěžený soubor (stejný SHA-256, prompt i model) se znovu neposílá. |
| `npm run extract -- data/vzorky/12345678_2024.pdf` | Jeden soubor. Přepínače: `--force`, `--model <id>`, `--bez-opakovani`, `--vystup <složka>`. |
| `npm run validate [-- <IČO>]` | Znovu spustí kontroly nad uloženými extrakcemi (bez API) + křížovou kontrolu mezi roky. `--uloz` zapíše výsledek. |
| `npm run tabulka -- <IČO> [--tis]` | Výkazy řádky × roky + ukazatele do terminálu, CSV do `data/tabulky/<IČO>.csv`. |
| `npm run golden -- <IČO> <rok>` | Šablona `data/golden/<IČO>_<rok>.csv` předvyplněná extrakcí k ruční kontrole. |
| `npm run eval [-- --detail]` | Přesnost proti golden setu, klíčové řádky zvlášť, **tiché chyby**. |
| `npm run naklady [-- --zdroj <složka>]` | Průměrné tokeny a cena na závěrku podle modelu. |
| `npm run fetch -- <IČO>` | Krok 1b, rozpracováno: zatím jen základní údaje z ARES. |

## Jak to funguje

1. **Extrakce** (`src/extract/`): celé PDF jako `document` blok, strukturovaný výstup přes `output_config.format` (JSON schéma, výkaz jako pole řádků). Model `claude-sonnet-5-5`, adaptivní thinking, effort `high`, streaming. Prompt je verzovaný v `src/extract/prompts/v1.md`; verze promptu a model se ukládají ke každému výsledku. Zapnutý je serverový fallback při odmítnutí bezpečnostním filtrem (`fallbacks: "default"`) – když nastane, je to vidět v záznamu (`fallback_used`) i ve výpisu.
2. **Normalizace**: částky na celé Kč (integer), původní hodnota a jednotka zůstávají v `original`.
3. **Kontroly** (`src/validate/checks.ts`, čistý TypeScript, tolerance ±2 jednotky dokumentu):
   bilanční rovnost, součty podle hierarchie číselníku (netto, brutto i korekce), netto = brutto − korekce, VH v pasivech = VH ve výsledovce, provozní a finanční VH podle vzorce vyhlášky, VH před/po zdanění, čistý obrat, záporná aktiva, podezřelá jednotka.
4. **Při selhání** se extrakce zopakuje s `claude-opus-5-5` a seznamem nesedících rovnic (řádky + strany). Když selže znovu → `k_revizi`. Nic se „nedorovnává“.
5. **Stavy**: `ok` / `ok_po_opakovani` / `k_revizi` / `chyba_dokumentu`.

Číselník (`src/schema/radky.ts`) pokrývá přílohy 1–3 vyhlášky č. 500/2002 Sb. ve znění od roku 2016 (239 řádků). Starší závěrky (před 2016) model mapuje jen tam, kde význam sedí, a zapíše to do `meta.legislation` a `notes`.

### Dvě vědomé konvence (nejsou to tiché opravy)

- **Korekce se záporným znaménkem**: některý software tiskne korekce aktiv záporně. Když netto = brutto + korekce sedí, je to jen varování `KOREKCE_ZAPORNE`.
- **Kladná aktivace**: vyhláška uvádí „Aktivace (-)“ záporně. Když provozní VH sedí s opačným znaménkem, je to varování `AKTIVACE_ZNAMENKO`. Přidaná hodnota počítá aktivaci vždy jako snížení nákladů.

Čísla se v obou případech ukládají přesně tak, jak jsou v dokumentu.

## Co je potřeba od vás

1. Stáhnout 10–20 PDF do `data/vzorky/` podle pestré sady v zadání (velká a.s. s auditem, malá s.r.o. ve zkráceném rozsahu, sken, účelové členění, Kč i tis. Kč, jedna firma za 3 roky po sobě).
2. `npm run extract`, pak pro 5 závěrek `npm run golden -- <IČO> <rok>`, opravit CSV proti PDF a spustit `npm run eval`.
3. Ceny: `npm run naklady`; pro Opus na stejné sadě `npm run extract -- --model claude-opus-5-5 --bez-opakovani --vystup data/extrakce-opus` a `npm run naklady -- --zdroj data/extrakce-opus`.

## Struktura

```
src/
  schema/      číselník řádků (radky.ts), typy, JSON schéma pro Clauda
  extract/     volání Claude API, prompty (prompts/v1.md), normalizace, pipeline
  validate/    účetní kontroly, křížová kontrola let
  fetch/       ARES + (později) justice.cz, šetrný HTTP klient
  report/      tabulka, ukazatele, golden set, eval
  cli/         vstupní body npm skriptů
test/          testy na syntetické závěrce
data/          NEcommitovat: vzorky/, extrakce/, golden/, tabulky/, cache/
docs/          zadání, roadmapa, design systém pro fázi 2
```
