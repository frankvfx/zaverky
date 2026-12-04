import { EMPTY, MINUS, NBSP } from "@/minimal";

/** Celé Kč → "12 450 000" (nebo v tis. Kč → "12 450"). Zápor s pravým minus. */
export function formatKc(v: number | null | undefined, unit: "Kc" | "tis" = "Kc"): string {
  if (v === null || v === undefined) return EMPTY;
  const n = unit === "tis" ? Math.round(v / 1000) : v;
  const s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return n < 0 ? MINUS + s : s;
}

export function formatPct(x: number | null | undefined, digits = 1): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return EMPTY;
  const r = Math.round(Math.abs(x) * 100 * 10 ** digits) / 10 ** digits;
  const [i, f = ""] = String(r).split(".");
  return `${x < 0 && r !== 0 ? MINUS : ""}${i},${f.padEnd(digits, "0")}${NBSP}%`;
}

export function formatRatio(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return EMPTY;
  const r = Math.round(Math.abs(x) * 100) / 100;
  const [i, f = ""] = String(r).split(".");
  return `${x < 0 ? MINUS : ""}${i},${f.padEnd(2, "0")}`;
}

export function formatUsd(x: number | null | undefined): string {
  if (x === null || x === undefined) return EMPTY;
  const r = Math.round(x * 100) / 100;
  const [i, f = ""] = String(r).split(".");
  return `${i},${f.padEnd(2, "0")}${NBSP}USD`;
}
