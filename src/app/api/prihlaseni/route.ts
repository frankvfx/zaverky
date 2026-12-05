import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_S, sameOrigin, safeEqual, sessionToken } from "@/server/auth";

export async function POST(req: Request) {
  if (!sameOrigin(req.method, req.headers.get("origin"), req.headers.get("host"))) {
    return NextResponse.json({ error: "Požadavek z cizího webu byl odmítnut." }, { status: 403 });
  }
  const { password } = (await req.json().catch(() => ({}))) as { password?: unknown };
  const expected = process.env.APP_PASSWORD;
  if (!expected) return NextResponse.json({ error: "Aplikace není nastavená: chybí APP_PASSWORD." }, { status: 500 });
  if (typeof password !== "string" || !safeEqual(password, expected)) {
    await new Promise((r) => setTimeout(r, 800)); // zpomalení hádání
    return NextResponse.json({ error: "Nesprávné heslo." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await sessionToken(expected), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
  return res;
}
