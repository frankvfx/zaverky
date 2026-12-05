/**
 * Cesta pro návrat po přihlášení. Povolí jen cestu v rámci aplikace:
 * "//evil.cz", "/\\evil.cz" nebo "https://…" by poslaly uživatele na cizí web.
 */
export function safeBackPath(back: string | null | undefined): string {
  if (!back || !back.startsWith("/") || back.startsWith("//") || back.startsWith("/\\")) return "/";
  if (/[\u0000-\u001f\\]/.test(back)) return "/";
  return back;
}
