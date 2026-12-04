/** Volání API z prohlížeče: chyba serveru se vrací jako Error s českým textem. */
export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    if (res.status === 401) window.location.href = "/prihlaseni";
    throw new Error(body.error ?? `Server odpověděl chybou ${res.status}.`);
  }
  return body;
}
