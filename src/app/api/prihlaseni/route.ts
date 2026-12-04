import { NextResponse } from "next/server";
import { SESSION_COOKIE, safeEqual, sessionToken } from "@/server/auth";

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  const expected = process.env.APP_PASSWORD;
  if (!expected) return NextResponse.json({ error: "Aplikace není nastavená: chybí APP_PASSWORD." }, { status: 500 });
  if (!password || !safeEqual(password, expected)) {
    await new Promise((r) => setTimeout(r, 800)); // zpomalení hádání
    return NextResponse.json({ error: "Nesprávné heslo." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await sessionToken(expected), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
