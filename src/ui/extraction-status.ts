import type { Status } from "@/minimal";

export type ExtractionStatus = "ceka" | "bezi" | "ok" | "ok_po_opakovani" | "k_revizi" | "chyba_dokumentu" | "selhalo";

/** Stav analýzy jako text s fakty (značka stavu z design systému). */
export function extractionStatus(s: ExtractionStatus | null | undefined, errors = 0, attempt = 0, fromData = false): Status {
  switch (s) {
    case "ok":
      return { kind: "paid", text: fromData ? "Ověřeno (z datového souboru)" : "Ověřeno" };
    case "ok_po_opakovani":
      return { kind: "paid", text: "Ověřeno (2. pokus)" };
    case "k_revizi":
      return { kind: "overdue", text: `K revizi: ${errors} ${errors === 1 ? "chyba" : errors >= 2 && errors <= 4 ? "chyby" : "chyb"}` };
    case "chyba_dokumentu":
      return { kind: "cancelled", text: "Není účetní závěrka" };
    case "selhalo":
      return { kind: "overdue", text: "Analýza selhala" };
    case "ceka":
    case "bezi":
      return { kind: "due", text: attempt >= 1 ? "Analyzuje se (2. pokus, Opus)" : "Analyzuje se" };
    default:
      return { kind: "draft", text: "Neanalyzováno" };
  }
}
