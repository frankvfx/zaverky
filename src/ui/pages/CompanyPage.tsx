"use client";
// Obrazovka DETAIL FIRMY: údaje z ARES → stažení ze Sbírky listin (nebo ruční
// nahrání) → tabulka listin. Primární akce: Analyzovat. Stažené PDF se analyzují samy.
import { useCallback, useEffect, useRef, useState, type Key } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert, App, Button, Descriptions, Form, Input, Upload } from "antd";
import type { TableColumnType, UploadFile } from "antd";
import {
  Actions, DataTable, Fields, LoadError, Page, Section, StatusText, alertTitle, dateColumn, textColumn, useConfirm,
} from "@/minimal";
import { api } from "@/ui/api";
import { extractionStatus, type ExtractionStatus } from "@/ui/extraction-status";
import { formatUsd } from "@/ui/numbers";
import type { CompanyInfo, DocItem } from "@/ui/types";

const PENDING: ExtractionStatus[] = ["ceka", "bezi"];

interface SbirkaYear { year: number; details: string[]; already: boolean }
interface YearImport { year: number; kind: "xml" | "pdf" | "preskoceno"; status: ExtractionStatus | null; file_name: string | null; note: string | null }
const MAX_BYTES = 30 * 1024 * 1024;

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function justiceUrl(ico: string): string {
  return `https://or.justice.cz/ias/ui/rejstrik-$firma?ico=${ico}`;
}

export function CompanyPage({ company, documents, loadError }: { company: CompanyInfo; documents: DocItem[]; loadError: string | null }) {
  const router = useRouter();
  const { message } = App.useApp();
  const confirm = useConfirm();
  const [docs, setDocs] = useState(documents);
  const [selected, setSelected] = useState<Key[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form] = Form.useForm<{ year: string }>();
  const searchParams = useSearchParams();
  const [fetching, setFetching] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const autoStarted = useRef(false);
  const running = useRef(false);
  const docsRef = useRef(docs);
  docsRef.current = docs;

  // Analýzy, které klient už viděl dokončené. Obnovení stránky (router.refresh) může
  // přinést starší stav ze serveru; ten nesmí hotovou analýzu vrátit do fronty.
  const finished = useRef(new Map<string, NonNullable<DocItem["extraction"]>>());
  useEffect(() => {
    setDocs(
      documents.map((d) => {
        const known = d.extraction && finished.current.get(d.extraction.id);
        return known && PENDING.includes(d.extraction!.status) ? { ...d, extraction: known } : d;
      }),
    );
  }, [documents]);

  // Postupně spouští kroky čekajících analýz (každý pokus = jeden požadavek na server).
  const runQueue = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (;;) {
        const next = docsRef.current.find((d) => d.extraction && PENDING.includes(d.extraction.status));
        if (!next?.extraction) break;
        let r: { extraction: { id: string; status: ExtractionStatus; attempts: unknown[]; cost_usd: number; error: string | null; record: { issues: { severity: string }[] } | null } };
        try {
          r = await api(`/api/extrakce/${next.extraction.id}/krok`, { method: "POST" });
        } catch (e) {
          setActionError(`Analýza ${next.year} (${next.file_name}) selhala: ${(e as Error).message}`);
          const fail = (ds: DocItem[]) =>
            ds.map((d) => (d.id === next.id && d.extraction ? { ...d, extraction: { ...d.extraction, status: "selhalo" as const, error: (e as Error).message } } : d));
          docsRef.current = fail(docsRef.current);
          setDocs(fail);
          continue;
        }
        const x = r.extraction;
        const updated: NonNullable<DocItem["extraction"]> = {
          ...next.extraction,
          id: x.id,
          status: x.status,
          attempts: x.attempts.length,
          cost_usd: Number(x.cost_usd),
          error: x.error,
          errors: (x.record?.issues ?? []).filter((i) => i.severity === "chyba").length,
        };
        const apply = (ds: DocItem[]) => ds.map((d) => (d.id === next.id ? { ...d, extraction: updated } : d));
        // Ref hned, ne až po vykreslení: jinak by další kolo smyčky vzalo stejnou analýzu znovu.
        docsRef.current = apply(docsRef.current);
        setDocs(apply);
        if (x.status === "bezi") await new Promise((res) => setTimeout(res, 5000)); // běží v jiném požadavku
        if (!PENDING.includes(x.status)) {
          const announced = finished.current.has(x.id);
          finished.current.set(x.id, updated);
          if (!announced) message.success(`Analýza závěrky ${next.year} dokončena: ${extractionStatus(x.status).text}.`);
        }
      }
    } finally {
      running.current = false;
    }
    router.refresh();
  }, [message, router]);

  useEffect(() => {
    if (docs.some((d) => d.extraction && PENDING.includes(d.extraction.status))) void runQueue();
  }, [docs, runQueue]);

  // Stažení ze Sbírky listin: seznam let, pak rok po roku (každý rok = jeden požadavek).
  const downloadSbirka = useCallback(async () => {
    setFetching(true);
    setFetchError(null);
    setNotes([]);
    setProgress("Načítám seznam listin ze Sbírky listin…");
    const found: string[] = [];
    let xml = 0;
    let pdf = 0;
    try {
      const { years } = await api<{ years: SbirkaYear[] }>(`/api/firmy/${company.ico}/sbirka`);
      const todo = years.filter((y) => !y.already);
      if (!years.length) {
        setFetchError("Ve Sbírce listin nejsou žádné účetní závěrky ani výroční zprávy této firmy.");
        return;
      }
      if (!todo.length) {
        message.info("Všechny roky ze Sbírky listin už v aplikaci jsou.");
        return;
      }
      for (const [i, y] of todo.entries()) {
        setProgress(`Stahuji závěrku ${y.year} (${i + 1} z ${todo.length})…`);
        try {
          const { result } = await api<{ result: YearImport }>(`/api/firmy/${company.ico}/sbirka/rok`, {
            method: "POST",
            body: JSON.stringify({ year: y.year, details: y.details }),
          });
          if (result.kind === "xml") xml++;
          if (result.kind === "pdf") pdf++;
          if (result.note) found.push(`${y.year}: ${result.note}`);
          if (result.kind !== "preskoceno") router.refresh(); // nové PDF hned začne analyzovat fronta
        } catch (e) {
          found.push(`${y.year}: stažení selhalo (${(e as Error).message})`);
        }
        setNotes([...found]);
      }
      message.success(`Staženo ze Sbírky listin: ${xml + pdf} závěrek. Z datových souborů ${xml}, k analýze PDF ${pdf}.`);
    } catch (e) {
      setFetchError((e as Error).message);
    } finally {
      setFetching(false);
      setProgress(null);
      router.refresh();
    }
  }, [company.ico, message, router]);

  // Po potvrzení firmy ve vyhledávání (?stahnout=1) stahujeme rovnou.
  useEffect(() => {
    if (autoStarted.current || loadError || searchParams.get("stahnout") !== "1") return;
    autoStarted.current = true;
    router.replace(`/firmy/${company.ico}`);
    void downloadSbirka();
  }, [company.ico, downloadSbirka, loadError, router, searchParams]);

  async function upload(v: { year: string }) {
    setUploadError(null);
    if (!file) {
      setUploadError("Vyberte PDF soubor se závěrkou.");
      return;
    }
    setUploading(true);
    try {
      const buf = await file.arrayBuffer();
      const sha = await sha256Hex(buf);
      const year = Number(v.year);
      const signed = await api<{ signedUrl: string; path: string }>(`/api/firmy/${company.ico}/nahrani`, {
        method: "POST",
        body: JSON.stringify({ year, sha256: sha }),
      });
      const put = await fetch(signed.signedUrl, {
        method: "PUT",
        body: buf,
        headers: { "Content-Type": "application/pdf", "x-upsert": "false", "cache-control": "max-age=3600" },
      });
      if (!put.ok) throw new Error(`Nahrání souboru do úložiště selhalo (${put.status}).`);
      await api(`/api/firmy/${company.ico}/listiny`, {
        method: "POST",
        body: JSON.stringify({ year, sha256: sha, fileName: file.name, bytes: file.size, path: signed.path }),
      });
      message.success(`Závěrka ${year} nahrána (${file.name}).`);
      setFile(null);
      form.resetFields();
      router.refresh();
    } catch (e) {
      setUploadError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  const selectedDocs = docs.filter((d) => selected.includes(d.id));
  const targets = selected.length ? selectedDocs : docs.filter((d) => !d.extraction || d.extraction.status === "selhalo");
  const busy = docs.some((d) => d.extraction && PENDING.includes(d.extraction.status));
  const analyzeReason = busy
    ? "Počkejte na dokončení probíhající analýzy."
    : !targets.length
      ? docs.length ? "Všechny listiny jsou analyzované. Pro novou analýzu je vyberte v tabulce." : "Nejdřív nahrajte závěrku."
      : null;

  async function analyze() {
    const again = targets.filter((d) => d.extraction && d.extraction.status !== "selhalo").length;
    const ok = await confirm({
      title: `Analyzovat ${targets.length === 1 ? `závěrku ${targets[0].year}` : `${targets.length} závěrek`}?`,
      content: `Každá závěrka se pošle do Claude API (obvykle 0,10–0,50 USD, při opakování s Opusem víc).${again ? ` ${again} z nich už analyzované jsou – vznikne nová analýza.` : ""}`,
      okText: "Analyzovat",
    });
    if (!ok) return;
    setActionError(null);
    try {
      const started = await Promise.all(
        targets.map((d) => api<{ extraction: { id: string; status: ExtractionStatus } }>(`/api/listiny/${d.id}/analyzovat`, { method: "POST" })),
      );
      setDocs((ds) =>
        ds.map((d) => {
          const i = targets.findIndex((t) => t.id === d.id);
          if (i < 0) return d;
          const x = started[i].extraction;
          return { ...d, extraction: { id: x.id, status: x.status, attempts: 0, cost_usd: 0, error: null, errors: 0 } };
        }),
      );
      setSelected([]);
    } catch (e) {
      setActionError((e as Error).message);
    }
  }

  async function remove() {
    const ok = await confirm({
      title: `Smazat ${selectedDocs.length === 1 ? `závěrku ${selectedDocs[0].year}` : `${selectedDocs.length} závěrek`}?`,
      content: "Smaže se PDF i všechny jeho analýzy. Nejde to vrátit.",
      okText: "Smazat",
      danger: true,
    });
    if (!ok) return;
    try {
      for (const d of selectedDocs) await api(`/api/listiny/${d.id}`, { method: "DELETE" });
      message.success(`Smazáno závěrek: ${selectedDocs.length}.`);
      setSelected([]);
      router.refresh();
    } catch (e) {
      setActionError((e as Error).message);
    }
  }

  const columns: TableColumnType<DocItem>[] = [
    { key: "year", title: "Rok", dataIndex: "year", width: 72, sorter: (a, b) => a.year - b.year, render: (v: number) => <span className="mn-num">{v}</span> },
    {
      ...textColumn<DocItem>("Soubor", "file_name"),
      render: (v: string, r) => (r.url ? <a href={r.url} target="_blank" rel="noreferrer">{v}</a> : v),
    },
    dateColumn<DocItem>("Nahráno", "created_at"),
    {
      key: "status",
      title: "Stav analýzy",
      width: 240,
      render: (_: unknown, r) => <StatusText status={extractionStatus(r.extraction?.status, r.extraction?.errors, r.extraction?.attempts, r.extraction?.fromData)} />,
    },
    {
      key: "cost",
      title: "Cena analýzy",
      align: "right",
      width: 120,
      render: (_: unknown, r) => <span className="mn-num">{r.extraction ? formatUsd(r.extraction.cost_usd) : "–"}</span>,
    },
  ];

  if (loadError) {
    return (
      <Page title={company.name}>
        <LoadError what="Firmu se nepodařilo načíst." detail={loadError} onRetry={() => router.refresh()} />
      </Page>
    );
  }

  const failed = docs.filter((d) => d.extraction?.status === "selhalo" && d.extraction.error);

  return (
    <Page
      title={company.name}
      actions={
        <>
          <Link href={`/firmy/${company.ico}/vykazy`}><Button>Výkazy a ukazatele</Button></Link>
          <Button type="link" href={justiceUrl(company.ico)} target="_blank">Sbírka listin na justice.cz</Button>
        </>
      }
    >
      <Section title="Údaje z ARES">
        <Descriptions
          size="small"
          column={2}
          items={[
            { key: "ico", label: "IČO", children: <span className="mn-code">{company.ico}</span> },
            { key: "lf", label: "Právní forma", children: company.legal_form ?? "–" },
            { key: "addr", label: "Sídlo", children: company.address ?? "–" },
            { key: "nace", label: "CZ-NACE", children: company.nace.length ? company.nace.join(", ") : "–" },
          ]}
        />
      </Section>

      <Section title="Sbírka listin">
        {fetchError && <Alert type="error" showIcon closable {...alertTitle(fetchError)} />}
        <Actions>
          <Button onClick={downloadSbirka} loading={fetching}>Stáhnout závěrky ze Sbírky listin</Button>
          <span className="mn-caption">
            {progress ??
              "Stáhne všechny roky, které v aplikaci ještě nejsou. Roky s datovým souborem jsou hotové hned, PDF se pošlou k analýze automaticky (obvykle 0,10–0,50 USD za rok)."}
          </span>
        </Actions>
        {notes.length > 0 && (
          <ul className="mn-caption">
            {notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        )}
      </Section>

      <Section title="Nahrát závěrku ručně">
        {uploadError && <Alert type="error" showIcon {...alertTitle(uploadError)} />}
        <Form form={form} layout="vertical" onFinish={upload} requiredMark={false} initialValues={{ year: String(new Date().getFullYear() - 1) }}>
          <Fields>
            <Form.Item
              name="year"
              label="Rok závěrky"
              rules={[
                { required: true, message: "Zadejte rok, za který je závěrka." },
                { pattern: /^(19|20)\d{2}$/, message: "Rok zadejte čtyřmi číslicemi, např. 2024." },
              ]}
            >
              <Input style={{ width: 96 }} inputMode="numeric" maxLength={4} />
            </Form.Item>
            <Form.Item label="PDF ze Sbírky listin" extra="Účetní závěrka nebo výroční zpráva, nejvýš 30 MB.">
              <Upload
                accept="application/pdf,.pdf"
                maxCount={1}
                fileList={file ? [{ uid: "1", name: file.name, status: "done" } as UploadFile] : []}
                beforeUpload={(f) => {
                  if (f.type && f.type !== "application/pdf") {
                    setUploadError("Soubor není PDF. Stáhněte závěrku ze Sbírky listin jako PDF.");
                    return Upload.LIST_IGNORE;
                  }
                  if (f.size > MAX_BYTES) {
                    setUploadError("Soubor je větší než 30 MB. Zkuste stáhnout samotnou účetní závěrku místo celé výroční zprávy.");
                    return Upload.LIST_IGNORE;
                  }
                  setUploadError(null);
                  setFile(f);
                  return false;
                }}
                onRemove={() => setFile(null)}
              >
                <Button>Vybrat soubor</Button>
              </Upload>
            </Form.Item>
            <Form.Item label=" ">
              <Button htmlType="submit" loading={uploading}>Nahrát závěrku</Button>
            </Form.Item>
          </Fields>
        </Form>
      </Section>

      <Section title="Závěrky">
        {actionError && <Alert type="error" showIcon closable {...alertTitle(actionError)} />}
        {failed.map((d) => (
          <Alert key={d.id} type="error" showIcon {...alertTitle(`Analýza závěrky ${d.year} selhala`)} description={d.extraction?.error} />
        ))}
        <Actions>
          <Button type="primary" disabled={!!analyzeReason} onClick={analyze}>
            {selected.length ? `Analyzovat vybrané (${selected.length})` : "Analyzovat"}
          </Button>
          <Button danger disabled={!selected.length || busy} onClick={remove}>Smazat vybrané</Button>
          {analyzeReason && <span className="mn-caption">{analyzeReason}</span>}
        </Actions>
        <DataTable<DocItem>
          rowKey="id"
          dataSource={docs}
          columns={columns}
          rowSelection={{ selectedRowKeys: selected, onChange: setSelected }}
          emptyText="Zatím žádné závěrky. Stáhněte je ze Sbírky listin tlačítkem výše."
        />
      </Section>
    </Page>
  );
}
