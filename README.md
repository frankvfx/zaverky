# Závěrky

Webová aplikace na analýzu účetních závěrek českých firem. Firmu najdete v ARES podle názvu nebo IČO, potvrdíte ji a aplikace sama stáhne závěrky ze Sbírky listin. Z datových souborů (XML) převezme čísla přímo, z PDF je vytěží přes Claude API. Pak výkazy zkontroluje účetními rovnicemi a ukáže je po letech i s ukazateli. Ke každému číslu je odkaz na stranu zdrojového PDF.

Pravidla projektu: [`CLAUDE.md`](CLAUDE.md). Zadání: [`docs/01-extrakce.md`](docs/01-extrakce.md) a [`docs/02-roadmap-a-hosting.md`](docs/02-roadmap-a-hosting.md).

## Obrazovky

| Obrazovka | Co na ní uděláte |
| --- | --- |
| **Firmy** (`/`) | Hledáte v ARES podle názvu nebo IČO. Kliknutím na firmu ji potvrdíte; nová firma se po otevření sama stáhne ze Sbírky listin. Bez hledání vidíte firmy, se kterými už pracujete. |
| **Detail firmy** (`/firmy/<IČO>`) | Údaje z ARES, tlačítko **Stáhnout závěrky ze Sbírky listin** (stáhne roky, které chybí) a ruční nahrání PDF. Stažená PDF se analyzují automaticky. |
| **Výkazy** (`/firmy/<IČO>/vykazy`) | Aktiva, pasiva, výsledovka a ukazatele jako řádky × roky, s meziroční změnou. Volíte tis. Kč nebo Kč. Číslo je odkaz na stranu v PDF. |
| **K revizi** (`/revize`) | Čísla, která neprošla kontrolami ani po opakování. U každého je odkaz na PDF na příslušné straně. |

## Stažení ze Sbírky listin

1. Server načte seznam účetních závěrek a výročních zpráv firmy na or.justice.cz. Šetrně: nejvýš 1 požadavek za sekundu, vlastní User-Agent s kontaktem, při 429/5xx exponenciální čekání.
2. Každý rok je samostatný požadavek (`maxDuration` 300 s). Když má rok datový soubor `UZ-….xml`, čísla se převezmou z něj, bez Clauda, a zkontrolují stejnými kontrolami jako výstup Clauda. Uloží se i PDF se stejným jménem kvůli odkazům na zdroj.
3. Bez datového souboru se PDF s výkazy (rozvaha, výkaz zisku a ztráty, výroční zpráva) spojí do jednoho souboru (`pdf-lib`) a jdou do analýzy. Přílohu a přehledy o peněžních tocích a vlastním kapitálu vynecháváme.
4. Roky, které už v aplikaci jsou, se přeskočí.

## Jak analýza funguje

1. PDF se nahraje přímo z prohlížeče do soukromého úložiště Supabase. Velké výroční zprávy tak neomezuje limit Vercelu na velikost požadavku.
2. **Pokus 1:** `claude-sonnet-5-5`. Celé PDF jde jako `document` blok, výstup je strukturovaný podle JSON schématu, s adaptivním thinkingem.
3. **Kontroly v TypeScriptu** (`src/validate/`). Bilance, součty podle hierarchie vyhlášky, netto = brutto − korekce, výsledek hospodaření v rozvaze proti výsledovce, provozní a finanční výsledek, daň, záporná aktiva a podezřelá jednotka. Tolerance je ±2 jednotky dokumentu.
4. **Pokus 2** (jen když kontroly selžou): `claude-opus-5-5` se seznamem nesedících rovnic. Když neprojde ani on, stav je **K revizi**. Čísla se nikdy „nedorovnávají“.
5. Každý pokus je samostatný požadavek (`maxDuration` 300 s), takže se vejde do limitu serverless funkce. Pokusy pouští stránka firmy, dokud je otevřená. Když ji zavřete, analýza pokračuje při dalším otevření.

U každé analýzy se ukládají tokeny a cena v USD (sloupec *Cena analýzy*).

## Nasazení (Vercel + Supabase)

1. **Supabase:** založte projekt. V *SQL Editor* spusťte postupně [`0001_init.sql`](supabase/migrations/0001_init.sql) (tabulky a soukromý bucket `zaverky`) a [`0002_grants.sql`](supabase/migrations/0002_grants.sql) (práva pro serverový klíč).
2. **Vercel:** *Add New → Project → Import* repozitáře `zaverky`. Framework se rozpozná sám (Next.js).
3. Ve Vercelu nastavte proměnné prostředí podle [`.env.example`](.env.example):
   - `ANTHROPIC_API_KEY`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API)
   - `APP_PASSWORD`: heslo pro přihlášení do aplikace
   - `ZAVERKY_CONTACT` (nepovinné): kontakt do User-Agentu pro ARES a justice.cz. Posílá se provozovatelům, proto ne osobní e-mail; může zůstat prázdné.
4. Spusťte **Redeploy**. Doménu u Českého hostingu napojíte záznamem `CNAME` na Vercel (viz roadmapa).

## Vývoj

```bash
npm install
cp .env.example .env.local   # vyplnit
npm run dev                  # http://localhost:3000
npm test                     # testy extrakce, kontrol a ukazatelů (bez volání API)
npm run lint                 # pravidla design systému minimal
npm run build
```

Pro měření přesnosti (golden set) zůstávají i skripty příkazové řádky: `extract`, `validate`, `golden`, `eval`, `tabulka`, `naklady`. Pracují se složkou `data/`.

## Struktura

```
src/
  app/         Next.js: stránky a API (route handlery)
  ui/          obrazovky a pomocné komponenty
  minimal/     design systém minimal (téma, DataTable, formáty, ESLint pravidla)
  server/      Supabase, ARES, přihlášení (jen server)
  schema/      číselník řádků podle vyhlášky 500/2002 Sb., typy, JSON schéma pro Clauda
  extract/     volání Claude API, prompty (prompts/v1.md), normalizace, pipeline
  validate/    účetní kontroly, křížová kontrola let
  report/      roky, ukazatele, golden set, eval
  cli/         skripty pro měření přesnosti
supabase/      SQL migrace
test/          testy na syntetické závěrce
```
