-- ליגת קרב בצירים: כיתות, תלמידים והגדרות. רק פונקציית השרת (liga) ניגשת לטבלאות.
create table public.liga_classes (
  code text primary key check (code ~ '^\d{4}$'),
  name text not null,
  created bigint not null
);
create table public.liga_students (
  cid text not null references public.liga_classes(code) on delete cascade,
  id text not null check (id ~ '^[a-z0-9]{12}$'),
  name text not null,
  name_key text not null,
  total integer not null default 0,
  games integer not null default 0,
  wins integer not null default 0,
  joined bigint not null,
  last bigint not null default 0,
  token_hash text not null,
  recovery text not null,
  note text not null default '',
  gid text,
  g_start bigint not null default 0,
  last_finish bigint not null default 0,
  primary key (cid, id),
  unique (cid, name_key),
  unique (cid, recovery)
);
create table public.liga_config (
  key text primary key,
  value jsonb not null
);
alter table public.liga_classes enable row level security;
alter table public.liga_students enable row level security;
alter table public.liga_config enable row level security;
revoke all on public.liga_classes, public.liga_students, public.liga_config from anon, authenticated;
