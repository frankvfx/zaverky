import "server-only";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Chybí proměnná prostředí ${name}. Doplňte ji ve Vercelu (Settings → Environment Variables) nebo do .env.local.`);
  return v;
}

export const env = {
  supabaseUrl: () => need("SUPABASE_URL"),
  // Nový formát klíče (sb_secret_…) i starý service_role JWT; supabase-js umí oba.
  supabaseKey: () => process.env.SUPABASE_SECRET_KEY || need("SUPABASE_SERVICE_ROLE_KEY"),
  appPassword: () => need("APP_PASSWORD"),
  contact: () => process.env.ZAVERKY_CONTACT?.trim() ?? "",
};

export const BUCKET = "zaverky";
