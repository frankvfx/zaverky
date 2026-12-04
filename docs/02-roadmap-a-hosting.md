# Roadmapa a hosting

Tento dokument je výhled. Neimplementuj z něj nic, dokud o to uživatel nepožádá.

## Fáze 2: webová aplikace pro jednu firmu

Obrazovky (podle design systému minimal: jedna tabulka nebo jeden formulář na obrazovku, jedno primární tlačítko):

1. **Vyhledání:** pole „Název nebo IČO“ → výsledky z ARES v tabulce (název, IČO, sídlo, právní forma). Odkaz na detail je název firmy.
2. **Detail firmy:** základní údaje a tabulka listin ze Sbírky listin (rok, typ, datum založení, stav analýzy). Primární akce: **Analyzovat**.
3. **Výkazy:** rozvaha a výsledovka jako řádky × roky, meziroční změna, ke každému číslu odkaz na stranu zdrojového PDF. Pod tím ukazatele. Stav kontrol u každého roku jako text („Kontroly v pořádku“ / „K revizi: aktiva ≠ pasiva o 12 000 Kč“).
4. **Komentář:** krátké shrnutí trendů a varovných signálů od Clauda, vždy s odkazem na čísla, ze kterých vychází.

Technika:

- Next.js (App Router) + Ant Design + `franks-theme.ts`.
- Supabase: Postgres (firmy, dokumenty, extrakce, řádky výkazů), Storage (PDF), později Auth.
- Extrakce trvá desítky sekund až minuty, proto neběží v HTTP požadavku. Tabulka `jobs` v Postgresu a samostatný worker, který úlohy zpracovává; UI zobrazuje stav.

## Fáze 3: vyhledávač

1. Import otevřených dat Registru ekonomických subjektů ČSÚ (obor CZ-NACE, okres sídla, kategorie počtu pracovníků, právní forma). Aktualizace dvakrát měsíčně.
2. Screener nad těmito daty: všechny firmy v oboru a regionu, nic nechybí.
3. Hromadné doplnění finančních dat pro vybrané obory přes Message Batches API (poloviční cena, výsledky do 24 hodin).
4. Filtry na tržby, EBITDA, marži, růst.

## Hosting (doporučení)

**Fáze 1 hosting nepotřebuje**, běží lokálně.

Pro fázi 2:

| Část | Kde | Proč |
| --- | --- | --- |
| Kód | GitHub (soukromé repo) | uživatel má účet; nasazení se spouští z něj |
| Databáze + PDF | Supabase | uživatel má účet; Postgres, úložiště i přihlašování v jednom |
| Web (Next.js) | Vercel | Next.js na něm běží bez nastavování, nasazení po každém pushi |
| Worker pro extrakci | Railway / Render, nebo VPS | dlouhé úlohy, na Vercelu by narážely na časové limity funkcí |
| Doména | Český hosting (zůstává tam) | jen DNS záznam, viz níže |

**Doména u Českého hostingu:** aplikace nemusí běžet u Českého hostingu, aby byla na vaší doméně. V DNS u Českého hostingu se přidá záznam `CNAME` pro subdoménu (např. `app.vasedomena.cz`) směřující na Vercel. Vercel pak sám zařídí HTTPS certifikát. Hlavní web na doméně zůstane beze změny.

**Proč ne sdílený webhosting Českého hostingu:** je postavený na PHP; Next.js a dlouho běžící worker potřebují Node.js server.

**Alternativa, pokud chcete mít všechno u Českého hostingu:** jejich virtuální server (VPS). Na něm poběží web i worker v Dockeru, data zůstanou v ČR a nejsou tam časové limity. Za to se o server staráte sami (aktualizace, zabezpečení, zálohy). Rozumné, až bude aplikace stabilní; na začátek je Vercel + Supabase méně práce.

**Komerční provoz:** bezplatný tarif Vercelu je určený pro osobní projekty. Až aplikaci začnou používat platící zákazníci, je potřeba placený tarif (nebo přechod na VPS). Ověřte aktuální podmínky.
