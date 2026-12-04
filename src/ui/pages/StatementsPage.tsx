"use client";
// Obrazovka VÝKAZY: výběr výkazu → jedna tabulka řádky × roky.
// Každé číslo odkazuje na stranu zdrojového PDF.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Form, Radio } from "antd";
import type { TableColumnType } from "antd";
import { DataTable, FilterBar, LoadError, Page, StatusText, alertTitle } from "@/minimal";
import { LINES, type Statement } from "@/schema/radky";
import type { DocumentMeta, ExtractionRecord, NormRow, Status as RecStatus } from "@/schema/types";
import { buildYears } from "@/report/years";
import { INDICATORS, computeIndicators } from "@/report/indicators";
import { extractionStatus } from "@/ui/extraction-status";
import { formatKc, formatPct, formatRatio } from "@/ui/numbers";

export interface SlimRecord {
  year: number;
  status: RecStatus;
  meta: DocumentMeta | null;
  rows: NormRow[];
  errors: number;
  url: string | null;
}

type View = "aktiva" | "pasiva" | "vzz" | "ukazatele";
type Unit = "tis" | "Kc";

interface TableRow {
  key: string;
  label: string;
  depth: number;
  bold: boolean;
  kind: "czk" | "pct" | "ratio";
  values: Record<number, number | null>;
  pages: Record<number, { page: number; url: string | null } | undefined>;
  note?: string;
}

const MAX_YEARS = 6;
const RANK: Record<RecStatus, number> = { chyba_dokumentu: 0, k_revizi: 1, ok_po_opakovani: 2, ok: 3 };

export function StatementsPage({ ico, name, records, loadError }: { ico: string; name: string; records: SlimRecord[]; loadError: string | null }) {
  const router = useRouter();
  const [view, setView] = useState<View>("aktiva");
  const [unit, setUnit] = useState<Unit>("tis");

  // Víc analýz stejného roku: vyhrává ta s lepším stavem.
  const recs = useMemo(() => [...records].sort((a, b) => a.year - b.year || RANK[a.status] - RANK[b.status]), [records]);
  const cols = useMemo(() => buildYears(recs as unknown as ExtractionRecord[]).slice(-MAX_YEARS), [recs]);
  const years = cols.map((c) => c.year);

  // Strana PDF pro každé číslo: běžné období z vlastní závěrky, odvozený rok z minulého období následující.
  const pageOf = useMemo(() => {
    const m = new Map<string, { page: number; url: string | null }>();
    for (const r of recs) {
      for (const row of r.rows) {
        if (row.previous !== null && !m.has(`${r.year - 1}:${row.code}`)) m.set(`${r.year - 1}:${row.code}`, { page: row.page, url: r.url });
      }
    }
    for (const r of recs) for (const row of r.rows) if (row.current !== null) m.set(`${r.year}:${row.code}`, { page: row.page, url: r.url });
    return m;
  }, [recs]);

  const vzzKind: Statement = cols.some((c) => [...c.values.keys()].some((k) => k.startsWith("VU_"))) ? "vzz_ucelove" : "vzz_druhove";

  const rows: TableRow[] = useMemo(() => {
    if (view === "ukazatele") {
      const ind = computeIndicators(cols);
      return INDICATORS.map((d) => ({
        key: d.id,
        label: d.name,
        depth: 0,
        bold: false,
        kind: d.kind,
        note: d.note,
        values: Object.fromEntries(cols.map((c) => [c.year, ind.get(c.year)?.[d.id] ?? null])),
        pages: {},
      }));
    }
    const st: Statement = view === "vzz" ? vzzKind : view;
    return LINES.filter((l) => l.statement === st && cols.some((c) => c.values.has(l.code))).map((l) => {
      const subtotal = /^\*+$/.test(l.label) || l.code.endsWith("_TOTAL");
      return {
        key: l.code,
        label: `${l.label && !subtotal ? l.label + " " : ""}${l.name}`,
        depth: subtotal ? 0 : Math.max(0, l.label.split(".").filter(Boolean).length - 1),
        bold: subtotal || l.label.split(".").filter(Boolean).length === 1,
        kind: "czk" as const,
        values: Object.fromEntries(cols.map((c) => [c.year, c.values.get(l.code) ?? null])),
        pages: Object.fromEntries(cols.map((c) => [c.year, pageOf.get(`${c.year}:${l.code}`)])),
      };
    });
  }, [view, cols, vzzKind, pageOf]);

  const fmt = (v: number | null, kind: TableRow["kind"]) =>
    kind === "pct" ? formatPct(v) : kind === "ratio" ? formatRatio(v) : formatKc(v, unit);

  const unitLabel = unit === "tis" ? "tis. Kč" : "Kč";
  const last = years.at(-1);
  const prev = years.at(-2);

  const columns: TableColumnType<TableRow>[] = [
    {
      key: "label",
      title: view === "ukazatele" ? "Ukazatel" : `Řádek (${unitLabel})`,
      render: (_: unknown, r) => (
        <span style={{ paddingLeft: r.depth * 16 }} className={r.bold ? "app-strong" : undefined}>
          {r.label}
          {r.note && <span className="mn-caption"> – {r.note}</span>}
        </span>
      ),
    },
    ...cols.map<TableColumnType<TableRow>>((c) => ({
      key: String(c.year),
      align: "right",
      width: 120,
      title: (
        <span>
          {c.year}
          <br />
          {c.source === "minule" ? (
            <span className="mn-caption">z min. období {c.year + 1}</span>
          ) : (
            <StatusText status={extractionStatus(c.status, recs.find((r) => r.year === c.year)?.errors ?? 0)} />
          )}
        </span>
      ),
      render: (_: unknown, r) => {
        const v = r.values[c.year] ?? null;
        const p = r.pages[c.year];
        const text = <span className="mn-num">{fmt(v, r.kind)}</span>;
        return v !== null && p?.url ? (
          <a className="app-pdf-link" href={`${p.url}#page=${p.page}`} target="_blank" rel="noreferrer" title={`Strana ${p.page} v PDF`}>
            {text}
          </a>
        ) : (
          text
        );
      },
    })),
  ];
  if (last !== undefined && prev !== undefined && view !== "ukazatele") {
    columns.push({
      key: "change",
      title: `Změna ${last}/${prev}`,
      align: "right",
      width: 112,
      render: (_: unknown, r) => {
        const a = r.values[last] ?? null;
        const b = r.values[prev] ?? null;
        return <span className="mn-num">{a !== null && b !== null && b !== 0 ? formatPct(a / Math.abs(b) - Math.sign(b)) : "–"}</span>;
      },
    });
  }

  const review = recs.filter((r) => r.status === "k_revizi").map((r) => r.year);

  return (
    <Page title={`${name} – výkazy`} actions={<Link href={`/firmy/${ico}`}><Button type="link">Zpět na firmu</Button></Link>}>
      <FilterBar>
        <Form.Item label="Výkaz">
          <Radio.Group value={view} onChange={(e) => setView(e.target.value)} optionType="button">
            <Radio.Button value="aktiva">Aktiva</Radio.Button>
            <Radio.Button value="pasiva">Pasiva</Radio.Button>
            <Radio.Button value="vzz">Výsledovka</Radio.Button>
            <Radio.Button value="ukazatele">Ukazatele</Radio.Button>
          </Radio.Group>
        </Form.Item>
        <Form.Item label="Jednotka">
          <Radio.Group value={unit} onChange={(e) => setUnit(e.target.value)} optionType="button">
            <Radio.Button value="tis">tis. Kč</Radio.Button>
            <Radio.Button value="Kc">Kč</Radio.Button>
          </Radio.Group>
        </Form.Item>
      </FilterBar>

      {loadError ? (
        <LoadError what="Výkazy se nepodařilo načíst." detail={loadError} onRetry={() => router.refresh()} />
      ) : (
        <>
          {review.length > 0 && (
            <Alert
              type="warning"
              showIcon
              {...alertTitle(`Závěrky ${review.join(", ")} neprošly kontrolami`)}
              description={<>Čísla mohou být chybně opsaná. Projděte je na obrazovce <Link href="/revize">K revizi</Link>.</>}
            />
          )}
          <DataTable<TableRow>
            rowKey="key"
            dataSource={rows}
            columns={columns}
            pagination={false}
            emptyText={<>Zatím žádné analyzované závěrky. Nahrajte a analyzujte je na <Link href={`/firmy/${ico}`}>stránce firmy</Link>.</>}
          />
          {view === "ukazatele" && (
            <span className="mn-caption">
              „–“ znamená, že vstup ve výkazech chybí (např. zkrácený rozsah bez výsledovky); ukazatel se nepočítá jako 0.
            </span>
          )}
        </>
      )}
    </Page>
  );
}
