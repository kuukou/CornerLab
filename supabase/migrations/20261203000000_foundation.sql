-- CornerLab — fundação do banco (PostgreSQL / Supabase)
--
-- Princípios:
--   * Negação por padrão: RLS habilitado em TODAS as tabelas, sem política de escrita pública.
--   * Separação de camadas:
--       ingest  → matéria-prima e quarentena (nunca exposta pela API)
--       core    → registros oficiais validados (nunca exposta diretamente)
--       api     → visões somente leitura, a única superfície pública
--   * Escrita apenas pelo papel `cornerlab_pipeline`, usado no GitHub Actions.
--   * Toda alteração em core gera linha de auditoria.
--
-- Fase 1 do produto publica snapshots estáticos (ver docs/architecture.md, ADR 0002).
-- Este schema prepara a persistência histórica e o reprocessamento.

begin;

-- ---------------------------------------------------------------- schemas
create schema if not exists ingest;
create schema if not exists core;
create schema if not exists api;
create schema if not exists audit;

revoke all on schema ingest, core, audit from public;
revoke all on schema ingest, core, audit from anon, authenticated;
revoke create on schema public from public;

-- ---------------------------------------------------------------- papel do pipeline
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'cornerlab_pipeline') then
    -- Sem senha aqui: definir via painel/CLI e guardar só como secret do GitHub.
    create role cornerlab_pipeline nologin;
  end if;
end $$;

-- ---------------------------------------------------------------- ingest (privado)
create table ingest.runs (
  id            uuid primary key default gen_random_uuid(),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  status        text not null check (status in ('running', 'published', 'blocked', 'failed')),
  requests_made integer not null default 0 check (requests_made >= 0),
  summary       jsonb not null default '{}'::jsonb
);

create table ingest.raw_pages (
  id            bigserial primary key,
  run_id        uuid not null references ingest.runs(id) on delete cascade,
  source_id     text not null check (source_id in ('ufcstats')),
  url           text not null check (url ~ '^https?://(www\.)?ufcstats\.com/'),
  content_sha256 char(64) not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  fetched_at    timestamptz not null default now(),
  byte_size     integer not null check (byte_size between 0 and 4194304),
  unique (url, content_sha256)
);

create table ingest.quarantine (
  id          bigserial primary key,
  run_id      uuid not null references ingest.runs(id) on delete cascade,
  entity      text not null check (entity in ('event', 'fighter', 'bout')),
  entity_id   text not null check (entity_id ~ '^[0-9a-f]{16}$'),
  reason      text not null,
  payload     jsonb,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text
);

-- ---------------------------------------------------------------- core (oficial)
create table core.fighters (
  id              char(16) primary key check (id ~ '^[0-9a-f]{16}$'),
  name            text not null check (length(name) between 1 and 120),
  nickname        text check (length(nickname) <= 120),
  weight_class    text,
  height_cm       numeric(5,1) check (height_cm between 140 and 230),
  reach_cm        numeric(5,1) check (reach_cm between 130 and 240),
  weight_kg       numeric(5,1) check (weight_kg between 45 and 180),
  stance          text,
  date_of_birth   date,
  record          jsonb not null,
  career          jsonb not null,
  derived         jsonb not null,
  source_url      text,
  content_sha256  char(64),
  collected_at    timestamptz not null,
  version         integer not null default 1 check (version >= 1),
  updated_at      timestamptz not null default now()
);

create table core.events (
  id            char(16) primary key check (id ~ '^[0-9a-f]{16}$'),
  name          text not null,
  event_date    date,
  location      text,
  status        text not null check (status in ('upcoming', 'completed')),
  source_url    text,
  collected_at  timestamptz not null,
  version       integer not null default 1,
  updated_at    timestamptz not null default now()
);

create table core.bouts (
  id            char(16) primary key check (id ~ '^[0-9a-f]{16}$'),
  event_id      char(16) not null references core.events(id) on delete restrict,
  bout_order    integer not null check (bout_order >= 0),
  weight_class  text,
  title_fight   boolean not null default false,
  a_id          char(16) not null references core.fighters(id) on delete restrict,
  b_id          char(16) not null references core.fighters(id) on delete restrict,
  winner_id     char(16) references core.fighters(id),
  outcome       text check (outcome in ('win', 'draw', 'nc')),
  method        text,
  method_detail text,
  end_round     smallint check (end_round between 1 and 5),
  end_time      text check (end_time ~ '^\d{1,2}:\d{2}$'),
  check (a_id <> b_id),
  check (winner_id is null or winner_id in (a_id, b_id))
);

create table core.fight_lines (
  fight_id      char(16) not null,
  fighter_id    char(16) not null references core.fighters(id) on delete cascade,
  payload       jsonb not null,
  primary key (fight_id, fighter_id)
);

create index on core.bouts (event_id);
create index on core.bouts (a_id);
create index on core.bouts (b_id);
create index on core.events (event_date desc);

-- ---------------------------------------------------------------- auditoria
create table audit.changes (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  actor       text not null default current_user,
  table_name  text not null,
  op          text not null,
  row_id      text,
  old_row     jsonb,
  new_row     jsonb
);

create or replace function audit.log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into audit.changes (table_name, op, row_id, old_row, new_row)
  values (
    tg_table_schema || '.' || tg_table_name,
    tg_op,
    coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id')),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;
revoke all on function audit.log_change() from public;

create trigger audit_fighters after insert or update or delete on core.fighters
  for each row execute function audit.log_change();
create trigger audit_events after insert or update or delete on core.events
  for each row execute function audit.log_change();
create trigger audit_bouts after insert or update or delete on core.bouts
  for each row execute function audit.log_change();

-- ---------------------------------------------------------------- RLS em tudo
do $$
declare t record;
begin
  for t in
    select schemaname, tablename from pg_tables
    where schemaname in ('ingest', 'core', 'audit')
  loop
    execute format('alter table %I.%I enable row level security', t.schemaname, t.tablename);
    if t.schemaname <> 'audit' then
      -- audit.changes é escrita pelo gatilho SECURITY DEFINER (dono); sem FORCE para o dono.
      execute format('alter table %I.%I force row level security', t.schemaname, t.tablename);
    end if;
  end loop;
end $$;

-- O pipeline escreve em ingest/core e só lê a auditoria. Ninguém mais escreve.
grant usage on schema ingest, core to cornerlab_pipeline;
grant select, insert, update on all tables in schema ingest to cornerlab_pipeline;
grant select, insert, update on all tables in schema core to cornerlab_pipeline;
grant usage, select on all sequences in schema ingest to cornerlab_pipeline;

create policy pipeline_all on ingest.runs        for all to cornerlab_pipeline using (true) with check (true);
create policy pipeline_all on ingest.raw_pages   for all to cornerlab_pipeline using (true) with check (true);
create policy pipeline_all on ingest.quarantine  for all to cornerlab_pipeline using (true) with check (true);
create policy pipeline_all on core.fighters      for all to cornerlab_pipeline using (true) with check (true);
create policy pipeline_all on core.events        for all to cornerlab_pipeline using (true) with check (true);
create policy pipeline_all on core.bouts         for all to cornerlab_pipeline using (true) with check (true);
create policy pipeline_all on core.fight_lines   for all to cornerlab_pipeline using (true) with check (true);
-- Sem DELETE para o pipeline: remoção de registro oficial é decisão administrativa.

-- ---------------------------------------------------------------- api (pública, só leitura)
-- As visões rodam com o dono (postgres) e expõem só colunas necessárias.
-- anon/authenticated recebem apenas SELECT nelas; nada nas tabelas.
create view api.fighters with (security_barrier = true) as
  select id, name, nickname, weight_class, height_cm, reach_cm, stance, date_of_birth,
         record, career, derived, collected_at
  from core.fighters;

create view api.events with (security_barrier = true) as
  select e.id, e.name, e.event_date, e.location, e.status, e.collected_at,
         coalesce(jsonb_agg(jsonb_build_object(
           'id', b.id, 'order', b.bout_order, 'weight_class', b.weight_class,
           'title_fight', b.title_fight, 'a_id', b.a_id, 'b_id', b.b_id,
           'winner_id', b.winner_id, 'outcome', b.outcome, 'method', b.method,
           'round', b.end_round, 'time', b.end_time
         ) order by b.bout_order) filter (where b.id is not null), '[]'::jsonb) as bouts
  from core.events e left join core.bouts b on b.event_id = e.id
  group by e.id;

revoke all on all tables in schema api from public, anon, authenticated;
grant usage on schema api to anon, authenticated;
grant select on api.fighters, api.events to anon, authenticated;

-- Novas tabelas/visões nascem fechadas.
alter default privileges in schema api revoke all on tables from anon, authenticated;
alter default privileges in schema core revoke all on tables from anon, authenticated;
alter default privileges in schema ingest revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges revoke execute on functions from public;

commit;
