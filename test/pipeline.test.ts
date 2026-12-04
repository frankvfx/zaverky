import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sampleOutput, setRow } from "./fixtures.ts";
import { extractFile } from "../src/extract/pipeline.ts";
import type { ClaudeCallResult } from "../src/extract/claude.ts";
import type { ExtractionOutput } from "../src/schema/types.ts";
import { crossYearChecks } from "../src/validate/crossyear.ts";
import { buildCompanyTable } from "../src/report/table.ts";
import { goldenTemplate, parseGolden } from "../src/report/golden.ts";
import { compare, summarize } from "../src/report/eval.ts";
import { LINE_BY_CODE } from "../src/schema/radky.ts";

function fakeCall(outputs: (ExtractionOutput | null)[]) {
  const calls: { model: string; userText: string }[] = [];
  const fn = async (o: { model: string; userText: string }): Promise<ClaudeCallResult> => {
    calls.push({ model: o.model, userText: o.userText });
    const out = outputs.shift() ?? null;
    return {
      output: out,
      raw: JSON.stringify(out),
      stop_reason: "end_turn",
      usage: [{ model: o.model, input_tokens: 50_000, output_tokens: 4_000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, cost_usd: 0.14, price_known: true }],
      cost_usd: 0.14,
      fallback_used: false,
      error: out ? null : "Odpověď není platný JSON",
      duration_ms: 1,
    };
  };
  return { fn, calls };
}

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "zaverky-"));
  const pdf = join(dir, "12345678_2024.pdf");
  writeFileSync(pdf, "%PDF-1.4 fake");
  return { dir, pdf, out: join(dir, "extrakce") };
}

test("ok na první pokus, žádné opakování", async () => {
  const { pdf, out } = setup();
  const f = fakeCall([sampleOutput()]);
  const r = await extractFile(pdf, { call: f.fn as any, outRoot: out });
  assert.equal(r.record.status, "ok");
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0]!.model, "claude-sonnet-5-5");
  assert.ok(r.path.endsWith("12345678/2024.json"));
  // cache: druhý běh nevolá API
  const f2 = fakeCall([]);
  const r2 = await extractFile(pdf, { call: f2.fn as any, outRoot: out });
  assert.equal(r2.skipped, true);
  assert.equal(f2.calls.length, 0);
});

test("selhání kontrol -> Opus se seznamem chyb -> ok_po_opakovani", async () => {
  const { pdf, out } = setup();
  const bad = setRow(sampleOutput(), "A_C_II_2_1", { current: 3_000 });
  const f = fakeCall([bad, sampleOutput()]);
  const r = await extractFile(pdf, { call: f.fn as any, outRoot: out });
  assert.equal(r.record.status, "ok_po_opakovani");
  assert.equal(f.calls[1]!.model, "claude-opus-5-5");
  assert.match(f.calls[1]!.userText, /C\.II\.2\. Krátkodobé pohledávky/);
  assert.match(f.calls[1]!.userText, /strana 3/);
  assert.equal(r.record.attempts.length, 2);
  assert.ok(Math.abs(r.record.totals.cost_usd - 0.28) < 1e-9);
});

test("dvakrát selže -> k_revizi, čísla se neupravují", async () => {
  const { pdf, out } = setup();
  const bad = setRow(sampleOutput(), "A_C_II_2_1", { current: 3_000 });
  const f = fakeCall([bad, bad]);
  const r = await extractFile(pdf, { call: f.fn as any, outRoot: out });
  assert.equal(r.record.status, "k_revizi");
  assert.equal(f.calls.length, 2);
  assert.equal(r.record.rows.find((x) => x.code === "A_C_II_2_1")!.current, 3_000_000);
  assert.ok(r.record.issues.some((i) => i.code === "SOUCET_RADKU"));
});

test("PDF není závěrka -> chyba_dokumentu bez opakování", async () => {
  const { pdf, out } = setup();
  const o = sampleOutput();
  o.meta.is_financial_statement = false;
  o.rows = [];
  const f = fakeCall([o]);
  const r = await extractFile(pdf, { call: f.fn as any, outRoot: out });
  assert.equal(r.record.status, "chyba_dokumentu");
  assert.equal(f.calls.length, 1);
});

test("křížová kontrola let, tabulka a ukazatele", async () => {
  const { dir, out } = setup();
  const recs = [];
  for (const [year, mutate] of [
    [2023, (o: ExtractionOutput) => o],
    [2024, (o: ExtractionOutput) => o],
  ] as const) {
    const pdf = join(dir, `12345678_${year}.pdf`);
    writeFileSync(pdf, `%PDF fake ${year}`);
    let o = mutate(sampleOutput());
    if (year === 2023) {
      // rok 2023: běžné období = minulé období závěrky 2024, kromě peněz (neshoda)
      o = { ...o, rows: o.rows.map((r) => ({ ...r, current: r.previous, previous: null, current_gross: null, current_adj: null })) };
      o = setRow(o, "A_C_IV", { current: 4_100 });
      o.meta.balance_sheet_date = "2023-12-31";
    }
    const f = fakeCall([o, o]);
    recs.push((await extractFile(pdf, { call: f.fn as any, outRoot: out })).record);
  }
  const cross = crossYearChecks(recs);
  assert.equal(cross.length, 1);
  assert.equal(cross[0]!.rows[0], "A_C_IV");
  assert.equal(cross[0]!.severity, "varovani");

  const t = buildCompanyTable(recs);
  assert.deepEqual(t.years, [2023, 2024]);
  assert.match(t.text, /Tržby\s+59 000 000\s+65 000 000/);
  assert.match(t.text, /Meziroční růst tržeb\s+–\s+10,2 %/);
  // EBITDA 2024 = 4 200 + 6 000 tis.
  assert.match(t.text, /EBITDA \(přibližně\)\s+\S+ \S+ \S+\s+10 200 000/);
  // čistý dluh 2024 = 8000 + 2000 − 4000
  assert.match(t.text, /Čistý dluh ≈ úvěry − peníze\s+[\d ]+\s+6 000 000/);
  assert.match(t.text, /Čistá marže\s+[\d, %]+\s+4,6 %/);
  assert.ok(t.csv.startsWith("﻿kod;oznaceni;nazev;2023;2024"));
});

test("ukazatel bez vstupu je –, ne 0", async () => {
  const { pdf, out } = setup();
  const o = sampleOutput();
  o.meta.scope = "zkraceny";
  o.meta.pl_classification = "chybi";
  o.rows = o.rows
    .filter((r) => r.statement !== "vzz" && LINE_BY_CODE.get(r.code)!.abridged)
    .map((r) => ({ ...r, current_gross: null, current_adj: null }));
  const f = fakeCall([o]);
  const r = await extractFile(pdf, { call: f.fn as any, outRoot: out });
  assert.equal(r.record.status, "ok");
  const t = buildCompanyTable([r.record]);
  assert.match(t.text, /\nTržby\s+–\s+–/);
  assert.match(t.text, /EBITDA \(přibližně\)\s+–/);
  assert.match(t.text, /Čistý dluh ≈ úvěry − peníze\s+–/);
  assert.match(t.text, /Vlastní kapitál \/ aktiva\s+58,7 %\s+60,0 %/);
});

test("golden šablona -> oprava uživatelem -> eval najde tichou chybu", async () => {
  const { pdf, out } = setup();
  // extrakce přepsala tržby za zboží (5 000 -> 6 000) i čistý obrat, takže kontroly sedí => tichá chyba
  let o = setRow(sampleOutput(), "VD_RII", { current: 6_000 });
  o = setRow(o, "VD_A_1", { current: 5_000 });
  o = setRow(o, "VD_A", { current: 41_000 });
  o = setRow(o, "VD_OBRAT", { current: 67_050 });
  const f = fakeCall([o]);
  const r = await extractFile(pdf, { call: f.fn as any, outRoot: out });
  assert.equal(r.record.status, "ok");
  const csv = goldenTemplate(r.record);
  // uživatel opraví podle PDF
  const fixed = csv
    .replace(/^(VD_RII;[^;]*;[^;]*;[^;]*;)6000;/m, "$15000;")
    .replace(/^(VD_A_1;[^;]*;[^;]*;[^;]*;)5000;/m, "$14000;")
    .replace(/^(VD_A;[^;]*;[^;]*;[^;]*;)41000;/m, "$140000;")
    .replace(/^(VD_OBRAT;[^;]*;[^;]*;[^;]*;)67050;/m, "$166050;");
  assert.notEqual(fixed, csv);
  const g = parseGolden(fixed);
  const s = summarize(compare(r.record, g));
  assert.equal(s.byOutcome.chybne, 4);
  assert.equal(s.silent, 4);
  assert.ok(s.keyAccuracy! < 1);
  assert.equal(s.byOutcome.navic, 0);
});
