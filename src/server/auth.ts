/**
 * Přihlášení jedním heslem (APP_PASSWORD). Cookie nese dobu platnosti a HMAC
 * podepsaný heslem, ne heslo. Změna hesla zneplatní všechna přihlášení.
 */
export const SESSION_COOKIE = "zaverky_session";
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 30;

async function hmac(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return Buffer.from(sig).toString("base64url");
}

/** Token "<platnost do v s>.<podpis>". */
export async function sessionToken(password: string, now = Date.now()): Promise<string> {
  const exp = Math.floor(now / 1000) + SESSION_MAX_AGE_S;
  return `${exp}.${await hmac(password, `zaverky-session-v2:${exp}`)}`;
}

export async function verifySession(token: string, password: string, now = Date.now()): Promise<boolean> {
  const m = /^(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return false;
  const exp = Number(m[1]);
  if (exp <= Math.floor(now / 1000) || exp > Math.floor(now / 1000) + SESSION_MAX_AGE_S) return false;
  return safeEqual(m[2], await hmac(password, `zaverky-session-v2:${exp}`));
}

export function safeEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/**
 * Ochrana proti CSRF navíc k SameSite cookie: měnící požadavek na API musí
 * přijít ze stejného původu. Prohlížeč posílá Origin u každého POST/DELETE.
 */
export function sameOrigin(method: string, origin: string | null, host: string | null): boolean {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
