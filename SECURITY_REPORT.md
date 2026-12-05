# Security report – Závěrky
Datum: 2026-12-05 · Režim: full + kontrola osobního e-mailu · Standardy: OWASP Top 10:2025, ASVS 5.0 L2 (přiměřeně aplikaci pro jednoho uživatele)

## Shrnutí
Aplikace neobsahuje uniklé klíče: `.env.local` je v `.gitignore`, v gitu ani v jeho historii žádný `.env` není, klientský bundle neobsahuje serverové klíče a `npm audit` nenašel zranitelné závislosti. Váš osobní e-mail není v kódu, v historii gitu (autor všech commitů je `Claude <noreply@anthropic.com>`), v PR na GitHubu, v artefaktu ani ve sdílených souborech. Jediné místo, kudy mohl odcházet, je proměnná `ZAVERKY_CONTACT`: její hodnota se posílala v hlavičce User-Agent na ARES a justice.cz. Teď je nepovinná a bez ní se žádný kontakt neposílá. Opraveno 6 nálezů (0 Critical, 0 High, 4 Medium, 2 Low), přidány bezpečnostní hlavičky a 4 regresní testy.

| Závažnost | Nalezeno | Opraveno | Zbývá |
|---|---|---|---|
| Critical | 0 | 0 | 0 |
| High | 0 | 0 | 0 |
| Medium | 5 | 4 | 1 (hádání hesla, vyžaduje nastavení ve Vercelu) |
| Low | 3 | 2 | 1 (podrobné chybové hlášky, ponecháno záměrně) |

## ⚠️ Akce pro vás (nelze udělat v kódu)
1. **Smažte nebo změňte `ZAVERKY_CONTACT` ve Vercelu.** Vercel → projekt *zaverky* → Settings → Environment Variables → `ZAVERKY_CONTACT` → Delete (nebo hodnotu nahraďte neosobní adresou). Pak Redeploy. Pokud jste tam zadal svůj e-mail a v aplikaci už hledal v ARES, ARES ho v hlavičkách požadavků dostal; zpětně to nejde vzít, ale další požadavky už ho neponesou.
2. **Spusťte v Supabase `supabase/migrations/0002_grants.sql`** (SQL Editor → vložit → Run). Opraví chybu „permission denied for table companies“ a odebere práva veřejným rolím `anon` a `authenticated`.
3. **Ověřte, že `SUPABASE_SERVICE_ROLE_KEY` ve Vercelu začíná `sb_secret_`** (ne `sb_publishable_`).
4. **Heslo aplikace aspoň 16 znaků** (`APP_PASSWORD`). Po nasazení této verze se budete muset jednou znovu přihlásit (změnil se formát přihlašovací cookie).
5. Doporučené: Vercel → Firewall → přidat pravidlo *Rate limit* pro cestu `/api/prihlaseni` (např. 10 požadavků za minutu z jedné IP).

## Nálezy a opravy

### [PRIV-1] Osobní e-mail v User-Agentu na ARES a justice.cz — Medium — A02 Security Misconfiguration / GDPR
- **Kde:** `src/fetch/http.ts:14`, `src/server/ares.ts:40`, `src/server/sbirka.ts:19`, `.env.example`, `README.md`
- **Problém:** návod i `.env.example` žádaly do `ZAVERKY_CONTACT` e-mail; CLI bez něj ani nefungovalo. Hodnota odcházela s každým požadavkem provozovatelům ARES a justice.cz.
- **Oprava:** kontakt je nepovinný ve webu i v CLI. Bez něj má User-Agent tvar `zaverky/0.x (analyza ucetnich zaverek; 1 req/s)`. `.env.example` a README výslovně říkají, ať tam není osobní e-mail. · **Test:** `User-Agent neobsahuje e-mail, když kontakt není nastavený`
- **Stav:** Opraveno v kódu, hodnotu ve Vercelu smažte (akce 1).
- **Poznámka:** `CLAUDE.md` žádá „User-Agent s kontaktem“. Pravidlo šetrnosti (1 req/s, backoff, vlastní User-Agent) zůstává; kontakt je teď volitelný podle vašeho přání.

### [SEC-1] Otevřené přesměrování po přihlášení — Medium — A01 Broken Access Control
- **Kde:** `src/app/prihlaseni/page.tsx:17`
- **Problém:** `?zpet=//evil.cz` prošlo kontrolou `startsWith("/")` a po přihlášení poslalo uživatele na cizí web.
- **Scénář:** phishingový odkaz na skutečnou přihlašovací stránku, který po zadání hesla přesměruje na podvrženou kopii.
- **Oprava:** `safeBackPath()` v `src/lib/safe-path.ts` pustí jen cestu v rámci aplikace. · **Test:** `návrat po přihlášení nepustí na cizí web`
- **Stav:** Opraveno, ověřeno v prohlížeči.

### [SEC-2] Přihlášení bez vypršení — Medium — A07 Identification and Authentication Failures
- **Kde:** `src/server/auth.ts`
- **Problém:** cookie byla HMAC konstanty; platila navždy (dokud se nezměnilo heslo) a ukradenou cookie nešlo omezit časem.
- **Oprava:** token nese dobu platnosti (30 dní) podepsanou HMAC; server ji kontroluje. · **Test:** `přihlášení: platný token projde, cizí heslo, úprava a vypršení ne`
- **Stav:** Opraveno.

### [SEC-3] Chybí ochrana proti CSRF nad rámec SameSite — Medium — A01
- **Kde:** `src/proxy.ts`, `src/app/api/prihlaseni/route.ts`
- **Problém:** měnící API (mazání listin, spouštění placené analýzy) spoléhalo jen na `SameSite=Lax`.
- **Oprava:** POST/DELETE na `/api/*` musí mít hlavičku `Origin` stejného webu, jinak 403. · **Test:** `API: měnící požadavek z cizího původu je odmítnut` + ověřeno curl
- **Stav:** Opraveno.

### [SEC-4] Zápis listiny s libovolnou cestou v úložišti — Medium — A01
- **Kde:** `src/app/api/firmy/[ico]/listiny/route.ts`
- **Problém:** cesta souboru, rok a otisk přišly od klienta a kontrolovalo se jen, že cesta začíná IČO. Listina mohla ukazovat na cizí soubor (`12345678/../…`) a jejím smazáním se smazal i ten.
- **Oprava:** server cestu sám odvodí z IČO, roku a otisku (stejně jako v kroku 1), validuje rok, otisk i velikost a ověří, že firma existuje.
- **Stav:** Opraveno.

### [SEC-5] Hádání hesla bez limitu — Medium — A07
- **Kde:** `src/app/api/prihlaseni/route.ts`
- **Problém:** 800 ms zpoždění zpomalí jen sériové pokusy; paralelní požadavky nic neomezuje. Serverless funkce nemají sdílenou paměť pro počítadlo bez další služby.
- **Stav:** Vyžaduje akci (4 a 5). Nová závislost (např. Upstash) by šla doplnit, pokud budete chtít.

### [SEC-6] Chybí bezpečnostní hlavičky — Low — A02
- **Kde:** `next.config.ts`
- **Oprava:** CSP (bez cizích skriptů, `frame-ancestors 'none'`, `form-action 'self'`), HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex`, vypnuté `X-Powered-By`. Ověřeno, že stránka v prohlížeči nehlásí porušení CSP.
- **Stav:** Opraveno. Kdyby něco v UI přestalo fungovat, upravuje se pole `csp` v `next.config.ts`.

### [SEC-7] Typová kontrola hesla — Low — A07
- **Kde:** `src/app/api/prihlaseni/route.ts`
- **Oprava:** heslo jiného typu než řetězec se odmítne jako chybné (dřív mohlo skončit chybou 500).
- **Stav:** Opraveno.

### [SEC-8] Podrobné chybové hlášky — Low — A10 Mishandling of Exceptional Conditions
- **Kde:** `src/server/http.ts:18`
- **Problém:** chyba 500 vrací text výjimky (např. z Supabase).
- **Stav:** Ponecháno záměrně: vidí ji jen přihlášený vlastník a pomáhá při ladění nasazení.

## Kontrola osobního e-mailu (kde jsem hledal)
- Soubory v repozitáři včetně `.env.example`, README, dokumentace: nenalezen.
- Historie gitu (obsah všech commitů) a autor/committer: nenalezen; všechny commity mají `Claude <noreply@anthropic.com>`.
- GitHub: popis PR #1, komentáře, metadata commitů přes API: nenalezen.
- Artefakt (importér a data), `/mnt/project-files/`, pracovní složky: nenalezen.
- Za běhu: jen přes `ZAVERKY_CONTACT` (viz PRIV-1). Lokální `.env.local` tuto proměnnou nemá, takže testovací požadavky na justice.cz z vývojového prostředí e-mail neposílaly.

## Prověřeno – bez problému / falešné pozitivy
- `src/lib/store.ts:5` „fallback na pevnou hodnotu“: jen výchozí složka `data`, ne secret.
- `src/minimal/MinimalProvider.tsx:23` `dangerouslySetInnerHTML`: vkládá naši konstantní CSS, žádný vstup uživatele.
- `src/ui/pages/CompanyPage.tsx:367` (XSS sink): text chyby se vykresluje přes React (escapováno).
- `SUPABASE_SERVICE_ROLE_KEY` v `.env.example`/`env.ts`: jen název proměnné; klíč se používá jen v `server-only` modulu, v klientském bundlu není.
- RLS: zapnuté na všech tabulkách bez politik, bucket `zaverky` je soukromý, prohlížeč dostává jen krátkodobé podepsané URL.
- SSRF: stahování ze Sbírky listin přijímá jen URL začínající `https://or.justice.cz/ias/ui/vypis-sl-detail?`, soubory jen z `/ias/content/download?id=`.
- Prompt injection z PDF: Claude nemá nástroje, výstup je JSON schéma a čísla ověřuje deterministický kód.
- Všechny API routy jsou za přihlášením (`src/proxy.ts`), kromě `/api/prihlaseni`.

## Hardening nad rámec (přidáno)
- Bezpečnostní hlavičky a CSP, kontrola `Origin`, vypršení přihlášení, migrace s odebráním práv `anon`/`authenticated`.

## Zbývající rizika a doporučení
- Rate limit přihlášení (akce 5).
- Omezit v Supabase bucket na typy `application/pdf` a XML a na maximální velikost.
- Při komerční verzi: skutečné uživatelské účty (Supabase Auth), RLS politiky podle vlastníka, MFA.

## Jak bylo ověřeno
- Skenery: vestavěný sken secrets (kód, git historie, klientský bundle), `npm audit` (0 zranitelností). gitleaks, semgrep, trivy a osv-scanner v prostředí nejsou a jejich instalaci prostředí nepovolilo.
- Testy: před 28/28, po 32/32. Typecheck, lint a `next build` prošly před i po.
- Naživo proti lokálnímu serveru: hlavičky (curl), přihlášení z cizího Originu → 403, DELETE s platnou cookie z cizího Originu → 403, stará cookie → 401, `?zpet=//evil.cz` po přihlášení zůstane v aplikaci, žádné porušení CSP v konzoli.
