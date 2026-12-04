"use client";
// Obrazovka typu SEZNAM: hledání (ARES) → jedna tabulka firem.
// Bez hledání tabulka ukazuje uložené firmy, s hledáním výsledky z ARES.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Form, Input } from "antd";
import { DataTable, FilterBar, LoadError, Page, docNumberColumn, textColumn } from "@/minimal";
import type { TableColumnType } from "antd";
import { api } from "@/ui/api";

interface Row {
  ico: string;
  name: string;
  legal_form: string | null;
  address: string | null;
  documents?: number;
  last_year?: number | null;
}

interface AresResult {
  ico: string;
  obchodniJmeno: string;
  pravniForma: string | null;
  sidlo: string | null;
}

const nameColumn: TableColumnType<Row> = {
  key: "name",
  title: "Název",
  dataIndex: "name",
  ellipsis: true,
  sorter: (a, b) => a.name.localeCompare(b.name, "cs"),
  render: (v: string, r) => <Link href={`/firmy/${r.ico}`}>{v}</Link>,
};

export function CompaniesPage({ companies, loadError }: { companies: Row[]; loadError: string | null }) {
  const router = useRouter();
  const [results, setResults] = useState<Row[] | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  async function search(v: { q?: string }) {
    const q = v.q?.trim() ?? "";
    setQuery(q);
    setSearchError(null);
    if (!q) {
      setResults(null);
      return;
    }
    setLoading(true);
    try {
      const r = await api<{ results: AresResult[] }>(`/api/ares?q=${encodeURIComponent(q)}`);
      setResults(r.results.map((x) => ({ ico: x.ico, name: x.obchodniJmeno, legal_form: x.pravniForma, address: x.sidlo })));
    } catch (e) {
      setSearchError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const showing = results ?? companies;
  const saved = new Map(companies.map((c) => [c.ico, c]));
  const columns: TableColumnType<Row>[] = [
    nameColumn,
    docNumberColumn<Row>("IČO", "ico", { href: (r) => `/firmy/${r.ico}`, Link }),
    textColumn<Row>("Sídlo", "address"),
    textColumn<Row>("Právní forma", "legal_form", { width: 220 }),
    {
      key: "documents",
      title: "Závěrek",
      align: "right",
      width: 96,
      render: (_: unknown, r: Row) => <span className="mn-num">{saved.get(r.ico)?.documents ?? 0}</span>,
    },
  ];

  return (
    <Page title="Firmy">
      <FilterBar<{ q?: string }> onFinish={search}>
        <Form.Item name="q" label="Název nebo IČO" rules={[{ min: 3, message: "Zadejte aspoň 3 znaky." }]}>
          <Input autoFocus allowClear placeholder="např. Kofola nebo 24261980" style={{ width: 320 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={loading}>Hledat v ARES</Button>
        {results && <Button type="link" onClick={() => search({})}>Zpět na uložené firmy</Button>}
      </FilterBar>

      {loadError && !results ? (
        <LoadError what="Uložené firmy se nepodařilo načíst." detail={loadError} onRetry={() => router.refresh()} />
      ) : searchError ? (
        <LoadError what="Vyhledávání v ARES selhalo." detail={searchError} onRetry={() => search({ q: query })} />
      ) : (
        <DataTable<Row>
          rowKey="ico"
          loading={loading}
          dataSource={showing}
          columns={columns}
          emptyText={
            results
              ? `ARES nenašel žádnou firmu pro „${query}“. Zkuste jiný název nebo celé IČO.`
              : "Zatím žádné firmy. Vyhledejte firmu podle názvu nebo IČO a otevřete ji."
          }
        />
      )}
    </Page>
  );
}
