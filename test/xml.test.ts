import { test } from "node:test";
import assert from "node:assert/strict";
import { parseUzXml } from "../src/extract/xml";
import { normalize } from "../src/extract/normalize";

// Syntetický datový soubor ve tvaru EPO (verze 06.xx), jen pár řádků.
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<Pisemnost verze="06.03"><DPPDP9>
<VetaD uv_rozsah="Z" uv_rozsah_rozv="Z" uv_vyhl="500" zdobd_od="1.1.2024" d_uv="31.12.2024" uz_rad="T" uv_mena="CZK"/>
<VetaUA c_radku="1" kc_brutto="120" kc_korekce="20" kc_netto="100" kc_netto_min="90"/>
<VetaUA c_radku="68" kc_brutto="5" kc_korekce="0" kc_netto="5" kc_netto_min="4"/>
<VetaUD c_radku="1" kc_sled="100" kc_min="90"/>
<VetaUD c_radku="21" kc_sled="1" kc_min="1"/>
<VetaUD c_radku="64" kc_sled="3" kc_min="2"/>
<VetaUB c_radku="1" kc_sled="500" kc_min="400"/>
</DPPDP9></Pisemnost>`;

test("datový soubor: hlavička, jednotka a mapování řádků EPO", () => {
  const { output, issues } = parseUzXml(XML, "12345678");
  assert.equal(output.meta.unit, "tis_Kc");
  assert.equal(output.meta.scope, "zkraceny");
  assert.equal(output.meta.balance_sheet_date, "2024-12-31");
  assert.equal(output.meta.period_from, "2024-01-01");
  const code = (st: string, label: string) => output.rows.find((r) => r.statement === st && r.label_in_doc === label)?.code;
  assert.equal(code("aktiva", "ř. 1"), "A_TOTAL");
  assert.equal(code("aktiva", "ř. 68"), "A_C_III");
  assert.equal(code("pasiva", "ř. 1"), "P_TOTAL");
  assert.equal(code("pasiva", "ř. 64"), "P_D");
  assert.equal(code("vzz", "ř. 1"), "VD_RI");
  // řádek 21 pasiv (A.IV.3) v číselníku není: varování, žádné tiché přiřazení
  assert.ok(issues.some((i) => i.code === "XML_NEZNAMY_RADEK" && i.severity === "varovani"));
  const n = normalize(output);
  assert.equal(n.rows.find((r) => r.code === "A_TOTAL")!.current, 100_000);
});

test("datový soubor v cizí měně se odmítne", () => {
  assert.throws(() => parseUzXml(XML.replace('uv_mena="CZK"', 'uv_mena="EUR"'), "12345678"), /EUR/);
});
