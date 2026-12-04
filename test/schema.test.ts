import { test } from "node:test";
import assert from "node:assert/strict";
import { LINES, LINE_BY_CODE } from "../src/schema/radky.ts";
import { EXTRACTION_JSON_SCHEMA } from "../src/schema/json-schema.ts";

test("kódy jsou unikátní a rodiče existují", () => {
  assert.equal(new Set(LINES.map((l) => l.code)).size, LINES.length);
  for (const l of LINES) if (l.parent) assert.ok(LINE_BY_CODE.has(l.parent), `${l.code} -> ${l.parent}`);
});

test("klíčové řádky ze zadání jsou v číselníku", () => {
  for (const c of ["A_TOTAL", "A_B", "A_B_I", "A_B_II", "A_B_III", "A_C", "A_C_I", "A_C_II_1", "A_C_II_2", "A_C_III", "A_C_IV",
    "P_TOTAL", "P_A", "P_A_I", "P_A_IV", "P_A_V", "P_BC", "P_B", "P_C_I", "P_C_II", "P_C_I_2", "P_C_II_2",
    "VD_RI", "VD_RII", "VD_A", "VD_A_1", "VD_B", "VD_C", "VD_D", "VD_E", "VD_RIII", "VD_F", "VD_PROV", "VD_J", "VD_FIN",
    "VD_PRED", "VD_L", "VD_PO", "VD_UO", "VD_OBRAT"]) {
    assert.ok(LINE_BY_CODE.get(c)?.key, `${c} má být klíčový`);
  }
});

test("písmeno I a římská I ve VZZ mají různé kódy", () => {
  assert.equal(LINE_BY_CODE.get("VD_RI")?.name, "Tržby z prodeje výrobků a služeb");
  assert.equal(LINE_BY_CODE.get("VD_I")?.name, "Úpravy hodnot a rezervy ve finanční oblasti");
  assert.equal(LINE_BY_CODE.get("VD_I")?.label, "I.");
});

test("JSON schéma dodrží limity strukturovaných výstupů", () => {
  let unions = 0;
  let optional = 0;
  const walk = (s: any) => {
    if (Array.isArray(s?.type) || s?.anyOf) unions++;
    if (s?.type === "object") {
      const req = new Set(s.required ?? []);
      for (const [k, v] of Object.entries(s.properties ?? {})) {
        if (!req.has(k)) optional++;
        walk(v);
      }
    }
    if (s?.items) walk(s.items);
  };
  walk(EXTRACTION_JSON_SCHEMA);
  assert.ok(unions <= 16, `vícetypových parametrů ${unions}`);
  assert.ok(optional <= 24, `nepovinných parametrů ${optional}`);
});
