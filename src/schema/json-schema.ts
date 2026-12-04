import { ALL_CODES } from "./radky.ts";

/**
 * JSON schéma pro strukturovaný výstup Clauda (output_config.format).
 * Limity strukturovaných výstupů: nejvýš 24 nepovinných parametrů a 16
 * parametrů s více typy. Proto: výkaz je pole řádků, všechna pole jsou
 * povinná, a "number | null" je jen tam, kde je opravdu potřeba (10×).
 */
const nullableNumber = { type: ["number", "null"] } as const;
const nullableString = { type: ["string", "null"] } as const;

export const EXTRACTION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["meta", "rows"],
  properties: {
    meta: {
      type: "object",
      additionalProperties: false,
      required: [
        "is_financial_statement",
        "ico",
        "company_name",
        "balance_sheet_date",
        "period_from",
        "period_to",
        "unit",
        "scope",
        "pl_classification",
        "legislation",
        "consolidated",
        "audit_report_attached",
        "audit_opinion",
        "avg_employees",
        "pages_balance_sheet",
        "pages_profit_loss",
        "notes",
      ],
      properties: {
        is_financial_statement: { type: "boolean" },
        ico: nullableString,
        company_name: nullableString,
        balance_sheet_date: { ...nullableString, description: "YYYY-MM-DD" },
        period_from: { ...nullableString, description: "YYYY-MM-DD" },
        period_to: { ...nullableString, description: "YYYY-MM-DD" },
        unit: { type: "string", enum: ["Kc", "tis_Kc", "mil_Kc"] },
        scope: { type: "string", enum: ["plny", "zkraceny"] },
        pl_classification: { type: "string", enum: ["druhove", "ucelove", "chybi"] },
        legislation: { type: "string", enum: ["od_2016", "pred_2016", "nelze_urcit"] },
        consolidated: { type: "boolean" },
        audit_report_attached: { type: "boolean" },
        audit_opinion: { type: "string", enum: ["bez_vyhrad", "s_vyhradou", "zaporny", "odmitnuti", "neni"] },
        avg_employees: nullableNumber,
        pages_balance_sheet: { type: "array", items: { type: "integer" } },
        pages_profit_loss: { type: "array", items: { type: "integer" } },
        notes: { type: "string" },
      },
    },
    rows: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["statement", "code", "label_in_doc", "current_gross", "current_adj", "current", "previous", "page"],
        properties: {
          statement: { type: "string", enum: ["aktiva", "pasiva", "vzz"] },
          code: { type: "string", enum: ALL_CODES },
          label_in_doc: { type: "string" },
          current_gross: nullableNumber,
          current_adj: nullableNumber,
          current: nullableNumber,
          previous: nullableNumber,
          page: { type: "integer" },
        },
      },
    },
  },
} as const;
