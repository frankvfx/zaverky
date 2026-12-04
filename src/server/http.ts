import "server-only";
import { NextResponse } from "next/server";

export class UserError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Obal route handleru: chyby vrací jako JSON { error } s českým textem. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof UserError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: (e as Error).message || "Neočekávaná chyba serveru." }, { status: 500 });
    }
  };
}

export function validIco(ico: string): string {
  if (!/^\d{8}$/.test(ico)) throw new UserError("IČO musí mít 8 číslic.");
  return ico;
}
