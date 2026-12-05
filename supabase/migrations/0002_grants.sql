-- Oprávnění k tabulkám.
-- Novější projekty Supabase nedávají roli service_role práva k tabulkám
-- automaticky (chyba „permission denied for table companies“). Aplikace
-- přistupuje k databázi jen ze serveru tajným klíčem (service_role).
-- Role anon a authenticated (veřejný klíč, Data API) nepotřebují nic:
-- RLS je zapnuté bez politik a práva jim navíc odebíráme.

grant usage on schema public to service_role;
grant all on table companies, documents, extractions to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke all on table companies, documents, extractions from anon, authenticated;
