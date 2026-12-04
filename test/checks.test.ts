import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleOutput, setRow } from "./fixtures.ts";
import { normalize } from "../src/extract/normalize.ts";
import { runChecks } from "../src/validate/checks.ts";

const check = (o = sampleOutput()) => {
  const n = normalize(o);
  return [...n.issues, ...runChecks(o.meta, n.rows)];
};
const codes = (o = sampleOutput()) => check(o).filter((i) => i.severity === "chyba").map((i) => i.code);

test("konzistentní závěrka projde bez chyb a varování", () => {
  assert.deepEqual(check(), []);
});

test("normalizace převede tis. Kč na celé Kč a zachová originál", () => {
  const n = normalize(sampleOutput());
  const t = n.rows.find((r) => r.code === "A_TOTAL")!;
  assert.equal(t.current, 50_000_000);
  assert.equal(t.original.current, 50_000);
  assert.equal(t.original.unit, "tis_Kc");
});

test("tolerance ±2 jednotky dokumentu", () => {
  assert.deepEqual(codes(setRow(sampleOutput(), "P_TOTAL", { current: 50_002 })).filter((c) => c === "BILANCNI_ROVNOST"), []);
  assert.ok(codes(setRow(sampleOutput(), "P_TOTAL", { current: 50_003 })).includes("BILANCNI_ROVNOST"));
});

test("přepis číslice v podřízeném řádku zachytí součtová kontrola", () => {
  const c = check(setRow(sampleOutput(), "A_C_II_2_1", { current: 3_000 })); // 8000 -> 3000
  const s = c.find((i) => i.code === "SOUCET_RADKU");
  assert.ok(s);
  assert.ok(s.rows.includes("A_C_II_2"));
  assert.deepEqual(s.pages, [3]);
});

test("netto ≠ brutto − korekce", () => {
  assert.ok(codes(setRow(sampleOutput(), "A_B_II_2", { current_adj: 11_000 })).includes("NETTO_BRUTTO"));
});

test("korekce se záporným znaménkem jsou jen varování", () => {
  let o = sampleOutput();
  o = { ...o, rows: o.rows.map((r) => (r.statement === "aktiva" && r.current_adj ? { ...r, current_adj: -r.current_adj } : r)) };
  const c = check(o);
  assert.ok(c.some((i) => i.code === "KOREKCE_ZAPORNE" && i.severity === "varovani"));
  assert.ok(!c.some((i) => i.code === "NETTO_BRUTTO"));
});

test("VH v pasivech ≠ VH ve výsledovce", () => {
  const o = setRow(setRow(sampleOutput(), "P_A_V", { current: 3_500 }), "P_A", { current: 30_500 });
  const o2 = setRow(setRow(o, "P_TOTAL", { current: 50_500 }), "A_TOTAL", { current: 50_500 });
  assert.ok(codes(o2).includes("VH_ROZVAHA_VZZ"));
});

test("chybná daň rozbije VH po zdanění", () => {
  assert.ok(codes(setRow(setRow(sampleOutput(), "VD_L", { current: 900 }), "VD_L_1", { current: 900 })).includes("VH_PO_ZDANENI"));
});

test("provozní VH podle vzorce vyhlášky", () => {
  assert.ok(codes(setRow(setRow(sampleOutput(), "VD_D", { current: 15_100 }), "VD_D_1", { current: 11_300 })).includes("PROVOZNI_VH"));
});

test("kladná aktivace je varování o konvenci, ne chyba", () => {
  // aktivace 200 kladně: provozní VH ve výkazu zůstává 4200
  const c = check(setRow(sampleOutput(), "VD_C", { current: 200 }));
  assert.ok(c.some((i) => i.code === "AKTIVACE_ZNAMENKO" && i.severity === "varovani"));
  assert.ok(!c.some((i) => i.code === "PROVOZNI_VH"));
});

test("špatná jednotka u auditované firmy je chyba", () => {
  const o = sampleOutput();
  o.meta.unit = "Kc";
  assert.ok(codes(o).includes("JEDNOTKA_PODEZRELA"));
});

test("záporné netto aktiv je chyba", () => {
  assert.ok(codes(setRow(sampleOutput(), "A_C_IV_2", { previous: -4_000 })).includes("ZAPORNA_AKTIVA") );
});

test("duplicitní řádek s různými hodnotami", () => {
  const o = sampleOutput();
  o.rows.push({ ...o.rows.find((r) => r.code === "A_C_IV")!, current: 1 });
  assert.ok(codes(o).includes("DUPLICITNI_RADEK"));
});

test("chybí aktiva celkem", () => {
  const o = sampleOutput();
  o.rows = o.rows.filter((r) => r.code !== "A_TOTAL");
  assert.ok(codes(o).includes("CHYBI_CELKEM"));
});

test("zkrácený rozsah bez výsledovky projde", () => {
  const o = sampleOutput();
  o.meta.scope = "zkraceny";
  o.meta.pl_classification = "chybi";
  const keep = new Set(["A_TOTAL", "A_B", "A_B_I", "A_B_II", "A_C", "A_C_I", "A_C_II", "A_C_II_2", "A_C_IV", "A_D",
    "P_TOTAL", "P_A", "P_A_I", "P_A_IV", "P_A_V", "P_BC", "P_B", "P_C", "P_C_I", "P_C_II", "P_D"]);
  o.rows = o.rows.filter((r) => keep.has(r.code)).map((r) => ({ ...r, current_gross: null, current_adj: null }));
  assert.deepEqual(check(o), []);
});
