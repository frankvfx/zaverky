import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

let client: SupabaseClient | null = null;

/** Klient se service role klíčem – jen na serveru, nikdy v prohlížeči. */
export function db(): SupabaseClient {
  client ??= createClient(env.supabaseUrl(), env.supabaseKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
