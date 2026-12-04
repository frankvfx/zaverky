/** Přihlášení jedním heslem (APP_PASSWORD). Cookie nese HMAC, ne heslo. */
export const SESSION_COOKIE = "zaverky_session";

async function hmac(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return Buffer.from(sig).toString("base64url");
}

export async function sessionToken(password: string): Promise<string> {
  return hmac(password, "zaverky-session-v1");
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
