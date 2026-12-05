import { test } from "node:test";
import assert from "node:assert/strict";
import { safeBackPath } from "../src/lib/safe-path";
import { SESSION_MAX_AGE_S, sameOrigin, sessionToken, verifySession } from "../src/server/auth";

test("návrat po přihlášení nepustí na cizí web", () => {
  assert.equal(safeBackPath("/firmy/25532961"), "/firmy/25532961");
  for (const bad of [null, "", "https://evil.cz", "//evil.cz", "/\\evil.cz", "/\\/evil.cz", "javascript:alert(1)", "/a\nb"]) {
    assert.equal(safeBackPath(bad), "/", String(bad));
  }
});

test("přihlášení: platný token projde, cizí heslo, úprava a vypršení ne", async () => {
  const now = Date.UTC(2026, 11, 5);
  const t = await sessionToken("heslo-123", now);
  assert.equal(await verifySession(t, "heslo-123", now), true);
  assert.equal(await verifySession(t, "jine-heslo", now), false);
  const [exp, sig] = t.split(".");
  assert.equal(await verifySession(`${Number(exp) + 999}.${sig}`, "heslo-123", now), false);
  assert.equal(await verifySession(t, "heslo-123", now + (SESSION_MAX_AGE_S + 1) * 1000), false);
  assert.equal(await verifySession("", "heslo-123", now), false);
  assert.equal(await verifySession(sig, "heslo-123", now), false); // starý formát bez platnosti
});

test("API: měnící požadavek z cizího původu je odmítnut", () => {
  assert.equal(sameOrigin("GET", null, "zaverky.cz"), true);
  assert.equal(sameOrigin("POST", "https://zaverky.cz", "zaverky.cz"), true);
  assert.equal(sameOrigin("POST", "https://evil.cz", "zaverky.cz"), false);
  assert.equal(sameOrigin("DELETE", null, "zaverky.cz"), false);
  assert.equal(sameOrigin("POST", "null", "zaverky.cz"), false);
});

test("User-Agent neobsahuje e-mail, když kontakt není nastavený", async () => {
  delete process.env.ZAVERKY_CONTACT;
  const seen: string[] = [];
  const orig = globalThis.fetch;
  globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
    seen.push(new Headers(init?.headers).get("user-agent") ?? "");
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  try {
    const { politeGet } = await import("../src/fetch/http");
    await politeGet("https://ares.gov.cz/test-ua", { cache: false });
  } finally {
    globalThis.fetch = orig;
  }
  assert.equal(seen.length, 1);
  assert.match(seen[0], /^zaverky\//);
  assert.doesNotMatch(seen[0], /@|kontakt/);
});
