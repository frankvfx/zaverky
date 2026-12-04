/**
 * Ceny Claude API v USD za 1 milion tokenů (stav 11/2026, ověřte na
 * https://platform.claude.com/docs/en/about-claude/pricing).
 * Zápis do cache = 1,25 × vstup (5min TTL).
 */
export const MODELS = {
  extract: "claude-sonnet-5-5",
  retry: "claude-opus-5-5",
  cheap: "claude-haiku-5-5",
} as const;

interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

const PRICES: Record<string, Price> = {
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
  // možné záložní modely při odmítnutí (server-side fallback)
  "claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2 },
  "claude-opus-5": { input: 5, output: 25, cacheRead: 0.5 },
  "claude-opus-4-8": { input: 5, output: 25, cacheRead: 0.5 },
};

export interface UsageLike {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

export interface UsageRecord {
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
  cost_usd: number;
  price_known: boolean;
}

export function costOf(model: string, u: UsageLike): UsageRecord {
  const p = PRICES[model];
  const cw = u.cache_creation_input_tokens ?? 0;
  const cr = u.cache_read_input_tokens ?? 0;
  const cost = p
    ? (u.input_tokens * p.input + cw * p.input * 1.25 + cr * p.cacheRead + u.output_tokens * p.output) / 1_000_000
    : 0;
  return {
    model,
    input_tokens: u.input_tokens,
    output_tokens: u.output_tokens,
    cache_creation_input_tokens: cw,
    cache_read_input_tokens: cr,
    cost_usd: cost,
    price_known: !!p,
  };
}
