import Anthropic from "@anthropic-ai/sdk";
import { EXTRACTION_JSON_SCHEMA } from "../schema/json-schema.ts";
import type { ExtractionOutput } from "../schema/types.ts";
import { costOf, type UsageRecord } from "../lib/cost.ts";

export interface ClaudeCallResult {
  output: ExtractionOutput | null;
  raw: string;
  stop_reason: string | null;
  usage: UsageRecord[];
  cost_usd: number;
  fallback_used: boolean;
  error: string | null;
  duration_ms: number;
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  // Klíč z ANTHROPIC_API_KEY (.env.local), nebo přihlášení přes `ant auth login`.
  client ??= new Anthropic({ maxRetries: 4 });
  return client;
}

const MAX_PDF_BYTES = 32 * 1024 * 1024; // limit požadavku API

export async function callExtraction(opts: {
  model: string;
  system: string;
  pdf: Buffer;
  userText: string;
}): Promise<ClaudeCallResult> {
  const started = Date.now();
  if (opts.pdf.byteLength > MAX_PDF_BYTES * 0.74) {
    // base64 zvětší soubor o třetinu
    return fail(`PDF je příliš velké pro jeden požadavek (${(opts.pdf.byteLength / 1e6).toFixed(1)} MB).`, started);
  }
  try {
    const stream = getClient().beta.messages.stream({
      model: opts.model,
      max_tokens: 64000,
      // Při odmítnutí bezpečnostním klasifikátorem API samo zkusí záložní model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: {
        effort: "high",
        format: { type: "json_schema", schema: EXTRACTION_JSON_SCHEMA as unknown as Record<string, unknown> },
      },
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      messages: [
        {
          role: "user",
          content: [
            {
              type: "document",
              source: { type: "base64", media_type: "application/pdf", data: opts.pdf.toString("base64") },
            },
            { type: "text", text: opts.userText },
          ],
        },
      ],
    });
    const msg = await stream.finalMessage();

    const usage: UsageRecord[] = [];
    const iterations = msg.usage.iterations ?? [];
    let fallbackUsed = false;
    if (iterations.length) {
      for (const it of iterations) {
        if (it.type === "fallback_message") fallbackUsed = true;
        const model = "model" in it && typeof it.model === "string" ? it.model : opts.model;
        usage.push(costOf(model, it));
      }
    } else {
      usage.push(costOf(opts.model, msg.usage));
    }
    const cost = usage.reduce((s, u) => s + u.cost_usd, 0);
    const raw = msg.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    const base = {
      raw,
      stop_reason: msg.stop_reason,
      usage,
      cost_usd: cost,
      fallback_used: fallbackUsed,
      duration_ms: Date.now() - started,
    };
    if (msg.stop_reason === "refusal") return { ...base, output: null, error: "Model požadavek odmítl (refusal)." };
    if (msg.stop_reason === "max_tokens") return { ...base, output: null, error: "Odpověď byla useknuta (max_tokens)." };
    try {
      return { ...base, output: JSON.parse(raw) as ExtractionOutput, error: null };
    } catch (e) {
      return { ...base, output: null, error: `Odpověď není platný JSON: ${(e as Error).message}` };
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || /resolve authentication/i.test((e as Error).message)) {
      throw new Error("Chybí nebo je neplatný ANTHROPIC_API_KEY. Doplňte ho do .env.local (viz .env.example), nebo se přihlaste příkazem `ant auth login`.");
    }
    if (e instanceof Anthropic.RateLimitError) return fail(`Překročen limit API (429): ${e.message}`, started);
    if (e instanceof Anthropic.BadRequestError) return fail(`API odmítlo požadavek (400): ${e.message}`, started);
    if (e instanceof Anthropic.APIError) return fail(`Chyba API (${e.status ?? "?"}): ${e.message}`, started);
    throw e;
  }
}

function fail(error: string, started: number): ClaudeCallResult {
  return {
    output: null,
    raw: "",
    stop_reason: null,
    usage: [],
    cost_usd: 0,
    fallback_used: false,
    error,
    duration_ms: Date.now() - started,
  };
}
