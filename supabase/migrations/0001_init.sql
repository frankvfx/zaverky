-- Závěrky – schéma databáze (Supabase / Postgres).
-- Spusťte jednou v Supabase: SQL Editor → New query → vložit → Run.
-- Přístup má jen server aplikace (service role); RLS je zapnuté bez politik,
-- takže z prohlížeče s veřejným klíčem nejde číst nic.

create table if not exists companies (
  ico text primary key check (ico ~ '^\d{8}$'),
  name text not null,
  legal_form text,
  address text,
  nace text[] not null default '{}',
  ares_updated_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  ico text not null references companies(ico) on delete cascade,
  year int not null check (year between 1990 and 2100),
  file_name text not null,
  sha256 text not null,
  bytes int not null,
  storage_path text not null,
  created_at timestamptz not null default now(),
  unique (ico, sha256)
);
create index if not exists documents_ico_idx on documents (ico, year);

create table if not exists extractions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete cascade,
  ico text not null,
  year int not null,
  -- ceka | bezi | ok | ok_po_opakovani | k_revizi | chyba_dokumentu | selhalo
  status text not null default 'ceka',
  attempts jsonb not null default '[]',
  record jsonb,
  cost_usd numeric(12, 6) not null default 0,
  error text,
  step_started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists extractions_doc_idx on extractions (document_id, created_at desc);
create index if not exists extractions_ico_idx on extractions (ico, year);

alter table companies enable row level security;
alter table documents enable row level security;
alter table extractions enable row level security;

-- Soukromé úložiště PDF
insert into storage.buckets (id, name, public)
values ('zaverky', 'zaverky', false)
on conflict (id) do nothing;
