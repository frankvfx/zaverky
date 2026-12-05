import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sameOrigin, verifySession } from "./server/auth";

export async function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    return new NextResponse("Aplikace není nastavená: chybí APP_PASSWORD.", { status: 500 });
  }
  const isApi = req.nextUrl.pathname.startsWith("/api/");
  if (isApi && !sameOrigin(req.method, req.headers.get("origin"), req.headers.get("host"))) {
    return NextResponse.json({ error: "Požadavek z cizího webu byl odmítnut." }, { status: 403 });
  }
  const token = req.cookies.get(SESSION_COOKIE)?.value ?? "";
  if (token && (await verifySession(token, password))) return NextResponse.next();
  if (isApi) {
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
