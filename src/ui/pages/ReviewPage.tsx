"use client";
// Obrazovka typu VÝJIMKY: čísla, která neprošla kontrolami. Každý řádek má
// jednu akci (otevřít PDF na dané straně). Prázdný seznam = vše ověřeno.
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TableColumnType } from "antd";
import { DataTable, LoadError, Page, textColumn } from "@/minimal";

export interface ReviewRow {
  key: string;
  ico: string;
  company: string;
  year: number;
  check: string;
  message: string;
  page: number | null;
  url: string | null;
}

const CHECK_NAMES: Record<string, string> = {
  BILANCNI_ROVNOST: "Aktiva ≠ pasiva",
  SOUCET_RADKU: "Součet řádků",
  NETTO_BRUTTO: "Netto ≠ brutto − korekce",
  VH_ROZVAHA_VZZ: "VH rozvaha ≠ výsledovka",
  PROVOZNI_VH: "Provozní VH",
  FINANCNI_VH: "Finanční VH",
  VH_PRED_ZDANENIM: "VH před zdaněním",
  VH_PO_ZDANENI: "VH po zdanění",
  VH_ZA_OBDOBI: "VH za období",
  HRUBY_ZISK: "Hrubý zisk",
  ZAPORNA_AKTIVA: "Záporná aktiva",
  JEDNOTKA_PODEZRELA: "Podezřelá jednotka",
  CHYBI_CELKEM: "Chybí součet",
  ZADNE_RADKY: "Žádné řádky",
  CLENENI_NESEDI: "Členění výsledovky",
  DUPLICITNI_RADEK: "Duplicitní řádek",
  EXTRAKCE_SELHALA: "Extrakce selhala",
  NEZNAMY_KOD: "Neznámý řádek",
  VYKAZ_NESEDI: "Řádek v jiném výkazu",
};

const columns: TableColumnType<ReviewRow>[] = [
  { key: "company", title: "Firma", dataIndex: "company", ellipsis: true, width: 240, render: (v: string, r) => <Link href={`/firmy/${r.ico}/vykazy`}>{v}</Link> },
  { key: "year", title: "Rok", dataIndex: "year", width: 64, render: (v: number) => <span className="mn-num">{v}</span> },
  { key: "check", title: "Kontrola", dataIndex: "check", width: 200, render: (v: string) => CHECK_NAMES[v] ?? v },
  textColumn<ReviewRow>("Co nesedí", "message"),
  {
    key: "action",
    title: "",
    width: 180,
    render: (_: unknown, r) =>
      r.url ? (
        <a href={r.page ? `${r.url}#page=${r.page}` : r.url} target="_blank" rel="noreferrer">
          {r.page ? `Otevřít PDF, strana ${r.page}` : "Otevřít PDF"}
        </a>
      ) : null,
  },
];

export function ReviewPage({ rows, loadError }: { rows: ReviewRow[]; loadError: string | null }) {
  const router = useRouter();
  return (
    <Page title="K revizi">
      {loadError ? (
        <LoadError what="Seznam k revizi se nepodařilo načíst." detail={loadError} onRetry={() => router.refresh()} />
      ) : (
        <>
          <span className="mn-caption">
            Závěrky, u kterých automatické kontroly našly nesoulad i po opakované extrakci. Porovnejte čísla s PDF. Čísla se nikdy
            automaticky „nedorovnávají“.
          </span>
          <DataTable<ReviewRow>
            rowKey="key"
            dataSource={rows}
            columns={columns}
            emptyText="Nic k revizi. Všechny analyzované závěrky prošly kontrolami."
          />
        </>
      )}
    </Page>
  );
}
