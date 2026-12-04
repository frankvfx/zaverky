# minimal

Design guidelines pro fakturaci a provozní aplikace. Obrazovka existuje proto, aby člověk něco rozhodl nebo udělal, ne aby vypadala hezky na prvním screenshotu.

**minimal stojí na Ant Design.** Komponenty neprogramujeme – bereme je z Antu. My k nim dodáváme:

1. **téma** `ant/franks-theme.ts` – jeden soubor do `ConfigProvider`, Ant pak vypadá podle těchto pravidel,
2. **pravidla** – co z Antu používat, jak a co ne (oddíl *Ant Design: nastavení a pravidla*),
3. **prompt pro AI** – aby Claude generoval obrazovky v Antu podle těchto pravidel (oddíl *Prompt pro AI* hned pod principy).

## Principy

> „Dokonalosti nedosáhneme, když už není co přidat, ale když už není co odebrat.“
> — Antoine de Saint-Exupéry

1. **Funkce, ne forma.** Každý prvek na obrazovce musí mít úkol. Když nikdo neumí říct, k jakému rozhodnutí slouží, nepatří tam.
   > „Forma následuje funkci.“ — Louis Sullivan (1896, v originále „form ever follows function“)
   >
   > „Design není jen to, jak věc vypadá. Design je to, jak funguje.“ — Steve Jobs
2. **Data, ne inkoust.** Každý pixel nese informaci (Tufteho *data-ink ratio*). Žádné karty se stíny, přechody, ilustrace ani ikony u nadpisů.
   > „Dobrý design je co nejméně designu.“ — Dieter Rams, poslední z jeho deseti principů dobrého designu
3. **Předcházet, ne hlásit.** Validujeme vstup u dveří. Nestavíme obrazovky, které reportují chybějící nebo špatná data – taková data nesmí vzniknout.
4. **Nejdřív minimum.** Začíná se jednou tabulkou a jedním formulářem. Funkce se přidává ve chvíli, kdy ji někdo konkrétní potřebuje – ne „pro jistotu“.
   > „Méně je více.“ — Ludwig Mies van der Rohe
5. **Žádný dashboard bez rozhodnutí.** Graf nebo statistika vznikne jen tehdy, když umíme jmenovat, kdo se na ni dívá a co podle ní udělá.
6. **Jedna primární akce na obrazovku.** Jedno modré tlačítko. Ostatní jsou sekundární nebo textová.

## Prompt pro AI

Když kdokoli generuje obrazovku s Claude nebo jiným AI nástrojem, zkopíruje tento blok na začátek zadání:

```
Stavíš provozní/fakturační aplikaci v Reactu s Ant Design (antd)
a tématem minimal (soubor franks-theme.ts, už je v ConfigProvider).
- Minimum funkcí: jen to, co je v zadání. Žádné statistiky, grafy,
  dashboardy ani „užitečné“ funkce navíc. Když si nejsi jistý, vynech.
- Validuj vstupy ve Form.Item rules; nestav obrazovky, které hlásí
  chybějící data.
- Nepoužívej: Statistic, Progress, grafy, Card jako obal, barevné Tag,
  Badge, Avatar, Steps, Tooltip místo popisku, ikony u nadpisů.
  Nepřepisuj barvy ani velikosti – vše je v tématu.
- Tabulky: <Table size="small" sticky>, nikdy bordered; číselné sloupce
  přes amountColumn (vpravo, 12 450,00, záporné −); měna v názvu
  sloupce; součet přes Table.Summary; max. 8 sloupců; detail přes odkaz
  na čísle dokladu, žádný sloupec s akčními ikonami.
- Formuláře: Form layout="vertical"; DatePicker format="DD.MM.YYYY";
  InputNumber s desetinnou čárkou.
- Jedno tlačítko type="primary" na obrazovku.
- Na jedné obrazovce jedna tabulka nebo jeden formulář.
```

## Proč ne Material Design

Material (Google), Apple HIG a většina moderních knihoven jsou laděné pro spotřebitelské aplikace na telefonu: velké dotykové plochy, hodně vzduchu, měkké tvary. To je správně pro aplikaci, kterou člověk otevře dvakrát denně na gauči. Účetní ale pracuje 8 hodin denně s myší a klávesnicí a potřebuje vidět 30 faktur najednou, ne 8.

| Typ aplikace | Co je důležité | Vhodný základ |
| --- | --- | --- |
| Spotřebitelská mobilní (e-shop, sociální síť) | dotyk, emoce, značka | Material, Apple HIG |
| Marketingový web, landing page | dojem, příběh, konverze | vlastní styl, volná sazba |
| Provozní / účetní / fakturace | hustota, čitelnost čísel, rychlost | **Ant Design + minimal**, SAP Fiori (compact), IBM Carbon (compact) |
| Admin a interní nástroje | přehled, filtry, hromadné akce | AWS Cloudscape (compact), Carbon |
| Analytika, monitoring | srovnání v čase, výjimky | Carbon, vlastní grafy podle Tufteho |
| Vývojářské nástroje | hustota, klávesnice, monospace | GitHub Primer |

Všechny velké „podnikové“ systémy (SAP Fiori, Carbon, Cloudscape, Ant) mají kompaktní režim hustoty právě proto, že výchozí vzdušný vzhled pro práci s daty nestačí. Ant Design má navíc hotové datové komponenty (tabulka, filtry, formuláře), ale ve výchozím nastavení je vzdušný a barevný – proto téma minimal.

## Barvy

Aplikace je černobílá. Barva znamená vždy něco konkrétního:

- `ink` na `paper` – všechen text a všechna čísla.
- `action` – jediný akcent: odkaz, primární tlačítko, fokus. Nikdy dekorace.
- `negative` – po splatnosti, záporná částka, chyba. Vždy i s textem nebo znaménkem.
- `positive` – jen stav *Zaplaceno*. Kladné číslo není zelené, je normální.
- `warning` – jen *Blíží se splatnost*.
- `paper-sunken` – hlavička tabulky a řádek součtu. Žádné další plochy.

Barvy, které je nutné rozlišit, se liší i světlostí, ne jen odstínem – stav se dá přečíst i bez barvy (text „Po splatnosti 12 dní“).

**Modrá tečka.** Jediný barevný prvek identity je modrá tečka (`brand-blue`) se slovem *minimal*. Patří jen na obálku a do prezentací; v aplikaci se nepoužívá – tam zůstává černá na bílé a barva znamená stav.


## Typografie

Jedna rodina: **IBM Plex Sans** (Google Fonts, plná čeština), záložně Segoe UI / systémové písmo. **IBM Plex Mono** jen pro čísla dokladů, VS a IBAN.

- Tělo textu 14 px, tabulka 13 px, popisky a záhlaví sloupců 12 px v `ink-muted`.
- Žádné verzálky v záhlaví, žádné tenké řezy pod 400.
- Všechna čísla mají `font-variant-numeric: tabular-nums` – číslice mají stejnou šířku, takže řády jsou pod sebou.

## Čísla a data (česká pravidla)

- Částky: `12 450,00` – mezera jako oddělovač tisíců (nezlomitelná), desetinná čárka, vždy 2 místa.
- Měna v záhlaví sloupce (`Celkem (Kč)`), ne v každé buňce. Výjimka: jedna konečná částka k úhradě.
- Záporná čísla: pravé minus `−1 250,00` v barvě `negative`. Ne závorky, ne pomlčka.
- Čísla vždy zarovnaná **vpravo**, text vlevo, záhlaví sloupce zarovnané stejně jako jeho data.
- Datum v tabulce `04.12.2026` (stejná šířka, dobře se řadí), v textu `4. prosince 2026`.
- Prázdná hodnota: `–` v `ink-subtle`, nikdy prázdná buňka ani „N/A“.
- Součet: silná čára (`rule-strong`) nad řádkem součtu, tučně. Konečná částka dvojitou čarou pod ní – účetní konvence.

## Tabulky

Tabulka je hlavní komponenta celé aplikace.

- Řádek 28 px (`row-compact`), volitelně 36 px – přepíná si ho uživatel, ne designér.
- Jen vodorovné vlasové čáry (`rule`), žádná svislá mřížka, žádné zebrování.
- Silná čára pod záhlavím. Záhlaví zůstává při posunu nahoře (sticky).
- Ikona řazení jen u sloupce, podle kterého se právě řadí.
- Max. 8 sloupců. Co se nevejde, patří do detailu.
- Tabulka dostává celou šířku stránky – nikdy do modálního okna nebo karty.

## Rozložení

- Okraj stránky `space-4`, mezi bloky `space-6`, víc nikdy (`space-8` je strop).
- Hranaté rohy (`radius-0`) u tabulek a oddílů, 2 px u ovládacích prvků.
- Žádné stíny. Oddělení dělá čára nebo `paper-sunken`.
- Obrazovka seznamu: název → panel filtrů → tabulka → součet. Nic dalšího.

## Ant Design: nastavení a pravidla

Vlastní komponenty nestavíme. Používáme **Ant Design** (React) a tyto guidelines k němu přidávají dvě věci: **téma**, aby Ant vypadal jako tabulka z výroční zprávy, a **pravidla**, co z Antu používat a co ne.

Ověřeno proti antd 6.7 (funguje i na 5.x).

### Instalace

```bash
npm i antd dayjs
```

Písmo do `index.html`:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
```

Soubor `docs/design/franks-theme.ts` zkopírujte do projektu a obalte aplikaci:

```tsx
import { ConfigProvider, App as AntApp } from 'antd';
import csCZ from 'antd/locale/cs_CZ';
import dayjs from 'dayjs';
import 'dayjs/locale/cs';
import { franksTheme } from './franks-theme';

dayjs.locale('cs');

export function Root({ children }) {
  return (
    <ConfigProvider theme={franksTheme} locale={csCZ} componentSize="middle">
      <AntApp>{children}</AntApp>
    </ConfigProvider>
  );
}
```

Tmavé téma: `franksDarkTheme` ze stejného souboru.

### Co téma nastavuje

| Oblast | Hodnota | Proč |
| --- | --- | --- |
| Barvy | černá `#111` na bílé, jediný akcent `#1d4ed8` | barva vždy něco znamená |
| Stavové barvy | červená, zelená, oranžová jen pro stav | ne pro dekoraci |
| Písmo | IBM Plex Sans 14 px, tabulka 13 px | plná čeština, číslice stejné šířky |
| Ovládací prvky | výška 32 px, rohy 2 px | hutné, ale pohodlné pro myš |
| Tabulka | řádek cca 28 px (`size="small"`), jen vodorovné čáry | 30 faktur na obrazovce, ne 8 |
| Stíny | žádné (jen vyskakovací nabídky) | oddělení dělá čára, ne stín |
| Animace | vypnuté (`motion: false`) | provozní aplikace nemá co animovat |

Hustotu nastavujeme přímo tokeny, ne přes `compactAlgorithm`, aby rozměry seděly přesně.

### Tabulka – standardní nastavení

```tsx
import { Table } from 'antd';
import { amountColumn, formatAmount, formatDate } from './franks-theme';

const sum = (rows, key) => rows.reduce((s, r) => s + (r[key] ?? 0), 0);

<Table
  size="small"
  sticky
  rowKey="id"
  dataSource={invoices}
  pagination={{ pageSize: 50, showSizeChanger: false }}
  columns={[
    { title: 'Číslo', dataIndex: 'number', render: (v, r) => <a href={`/faktury/${r.id}`}>{v}</a> },
    { title: 'Odběratel', dataIndex: 'customer', ellipsis: true },
    { title: 'Splatnost', dataIndex: 'dueDate', render: formatDate, sorter: true },
    { title: 'Stav', dataIndex: 'status', render: (s, r) => <InvoiceStatus status={s} dueDate={r.dueDate} /> },
    { title: 'Celkem (Kč)', dataIndex: 'total', ...amountColumn },
  ]}
  summary={(rows) => (
    <Table.Summary fixed>
      <Table.Summary.Row>
        <Table.Summary.Cell index={0} colSpan={4}><strong>Celkem ({rows.length})</strong></Table.Summary.Cell>
        <Table.Summary.Cell index={4} align="right"><strong>{formatAmount(sum(rows, 'total'))}</strong></Table.Summary.Cell>
      </Table.Summary.Row>
    </Table.Summary>
  )}
/>
```

- `size="small"` vždy. `bordered` nikdy (svislá mřížka).
- Čísla přes `amountColumn`: vpravo, `tabular-nums`, formát `12 450,00`, záporná `−1 250,00` červeně.
- Měna v `title` sloupce, ne v buňce.
- Součet přes `summary` / `Table.Summary`, ne přes zvláštní kartu se statistikou nad tabulkou.
- Odkaz na detail je číslo dokladu. Žádný sloupec „Akce“ s ikonami v každém řádku; hromadné akce přes `rowSelection` a tlačítka nad tabulkou.
- Max. 8 sloupců. Tabulku nedávat do `Modal` ani do `Card`.

### Mapování komponent

| Náhled zde | Ant Design | Nastavení |
| --- | --- | --- |
| Table | `Table` | viz výše |
| Status | `Typography.Text` + `type` | `type="danger"` po splatnosti, `"warning"` blíží se, `"success"` zaplaceno; text vždy s fakty („Po splatnosti 6 dní“) |
| Button | `Button` | `type="primary"` max. jednou na obrazovce; jinak výchozí, `type="link"` pro Zrušit, `danger` pro storno |
| Field | `Form.Item` + `Input`, `InputNumber`, `DatePicker` | `layout="vertical"`; `InputNumber` s `decimalSeparator=","`; `DatePicker` s `format="DD.MM.YYYY"`; validace v `rules` |
| Summary | `Table` (`size="small"`, `pagination={false}`) nebo `Descriptions` | rekapitulace DPH; „K úhradě“ jediné velké číslo |
| Filtry | `Form layout="inline"` nad tabulkou | jen filtry, které se opravdu používají |
| Hlášení | `Alert` (`showIcon`), `App.useApp().message` | chyba = co se stalo a co dělat |

### Co z Antu nepoužíváme

Ant má přes 60 komponent. V provozní aplikaci je většina zbytečná a právě z nich vzniká přeplácanost.

- `Statistic`, `Progress`, grafy (Ant Design Charts) – jen když umíme jmenovat, kdo se na číslo dívá a co podle něj udělá.
- `Card` jako obal všeho – oddíl dělá nadpis a čára, ne rámeček se stínem.
- `Tag` v barvách duhy, `Badge` s tečkami a počty všude – stav je text.
- `Avatar`, `Carousel`, `Tour`, `FloatButton`, `Watermark`, `QRCode` – nemají ve fakturaci úkol.
- `Steps` pro formulář, který se vejde na jednu obrazovku.
- `Tooltip` jako náhrada popisku – co je důležité, je vidět.
- Ikony u nadpisů a v každém tlačítku.
- Ant Design Pro / ProComponents šablony – startují s dashboardem, který nikdo nechtěl.

## Komponenty

Náhledy v těchto guidelines ukazují **cílový vzhled** – tak má vypadat Ant s tématem minimal. V kódu se nepoužívají; každá komponenta má v návodu napsáno, kterou komponentu Antu a s jakým nastavením použít.

- **Table** → `Table size="small"` s `Table.Summary`.
- **Status** → `Typography.Text` s `type`.
- **Button** → `Button`, jedno `type="primary"`.
- **Field** → `Form.Item` + `Input` / `InputNumber` / `DatePicker`.
- **Summary** → malá `Table` nebo `Descriptions`.

