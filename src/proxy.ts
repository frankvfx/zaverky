import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, safeEqual, sessionToken } from "./server/auth";

export async function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    return new NextResponse("Aplikace není nastavená: chybí APP_PASSWORD.", { status: 500 });
  }
  const token = req.cookies.get(SESSION_COOKIE)?.value ?? "";
  if (token && safeEqual(token, await sessionToken(password))) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Nejste přihlášeni." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/prihlaseni";
  url.search = req.nextUrl.pathname === "/" ? "" : `?zpet=${encodeURIComponent(req.nextUrl.pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!prihlaseni|api/prihlaseni|_next/static|_next/image|favicon.ico).*)"],
};
