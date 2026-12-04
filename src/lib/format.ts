/** Výstupní formáty podle CLAUDE.md: 12 450 000, pravé minus −, datum 31.12.2025. */

const NBSP_THIN = " "; // obyčejná mezera – v terminálu i CSV čitelná

export function fmtInt(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  const abs = Math.abs(Math.round(n));
  const s = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP_THIN);
  return n < 0 && abs !== 0 ? `−${s}` : s;
}

export function fmtPct(x: number | null | undefined, digits = 1): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return "–";
  const s = Math.abs(x * 100).toFixed(digits).replace(".", ",");
  return `${x < 0 ? "−" : ""}${s} %`;
}

export function fmtRatio(x: number | null | undefined, digits = 2): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return "–";
  const s = Math.abs(x).toFixed(digits).replace(".", ",");
  return `${x < 0 ? "−" : ""}${s}`;
}

export function fmtUsd(x: number): string {
  return `$${x.toFixed(4)}`;
}

/** ISO "2025-12-31" -> "31.12.2025"; jiné vstupy vrátí beze změny. */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "–";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${m[3]}.${m[2]}.${m[1]}`;
}

/** Zarovnání tabulky do terminálu: první sloupec vlevo, ostatní vpravo. */
export function renderTable(rows: string[][], leftCols = 1): string {
  const widths: number[] = [];
  for (const r of rows) r.forEach((c, i) => (widths[i] = Math.max(widths[i] ?? 0, [...c].length)));
  return rows
    .map((r) =>
      r
        .map((c, i) => {
          const pad = (widths[i] ?? 0) - [...c].length;
          return i < leftCols ? c + " ".repeat(pad) : " ".repeat(pad) + c;
        })
        .join("  "),
    )
    .join("\n");
}

export function csvEscape(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV se středníkem (český Excel) a BOM, aby se diakritika otevřela správně. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return "﻿" + rows.map((r) => r.map(csvEscape).join(";")).join("\n") + "\n";
}

/** Jednoduchý parser CSV se středníkem nebo čárkou (podpora uvozovek). */
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, "");
  const firstLine = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = firstLine.includes(";") ? ";" : ",";
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      row.push(cell);
      out.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    out.push(row);
  }
  return out.filter((r) => r.some((c) => c.trim() !== ""));
}

/** "1 234 567", "−12 000", "-12000", "" -> number | null */
export function parseCzNumber(s: string | undefined): number | null {
  if (s === undefined) return null;
  const t = s.replace(/[\s  ]/g, "").replace(/−/g, "-").replace(",", ".");
  if (t === "" || t === "–" || t === "-") return null;
  const n = Number(t);
  if (!Number.isFinite(n)) throw new Error(`Neplatné číslo: "${s}"`);
  return n;
}
